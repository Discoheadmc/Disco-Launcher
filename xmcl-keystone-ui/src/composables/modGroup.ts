import { sort as sortFunc } from "@/composables/sortBy";
import { ModFile } from "@/util/mod";
import { ProjectEntry, ProjectFile } from "@/util/search";
import {
  InstanceContentGroupType,
  InstanceModsGroupServiceKey,
  InstanceModsGroupState,
  ModGroupData,
  normalizeModFileName,
} from "@xmcl/runtime-api";
import { ContextMenuItem } from "./contextMenu";
import { useService } from "./service";
import { useState } from "./syncableState";
import { Ref, computed, ref, shallowRef, watch, onMounted, onBeforeUnmount, markRaw } from "vue";

export type ProjectGroup<T extends ProjectFile = ProjectFile> = {
  name: string;
  projects: ProjectEntry<T>[];
  mtime: number;
};

export type GroupableProjectFile = ProjectFile & { fileName: string };

export function useModGroups<T extends GroupableProjectFile = ModFile>(
  isLocalView: Ref<boolean>,
  path: Ref<string>,
  items: Ref<ProjectEntry<T>[]>,
  sortBy: Ref<string>,
  contentType: InstanceContentGroupType = "mods",
) {
  const {
    getGroupState,
    updateModsGroups,
    getSharedGroupRules,
    updateSharedGroupRules,
  } = useService(InstanceModsGroupServiceKey);
  const { state } = useState(
    () => getGroupState(path.value, contentType),
    InstanceModsGroupState
  );

  onMounted(() => {
    if (contentType !== "mods") return;
    const cache = localStorage.getItem("modsGrouping");
    if (cache) {
      const parsed = JSON.parse(cache) as Record<
        string,
        Record<string, string>
      >;
      for (const [path, fileToGroup] of Object.entries(parsed)) {
        const result = {} as Record<string, ModGroupData>;
        for (const [file, group] of Object.entries(fileToGroup)) {
          if (!result[group]) {
            result[group] = { color: "", files: [] };
          }
          result[group].files.push(file);
        }
        updateModsGroups(path, result, contentType);
      }
      localStorage.removeItem("modsGrouping");
    }
  });

  const instanceModGroupping = computed({
    get: () => state.value?.groups ?? {},
    set: (v) => {
      updateModsGroups(path.value, v, contentType);
    },
  });

  const { t } = useI18n();
  const getGroupRuleId = (file: T) =>
    contentType === "mods" && "modId" in file && typeof file.modId === "string"
      ? file.modId
      : undefined;

  type GroupOrProject = ProjectGroup<T> | ProjectEntry<T>;

  const getStorageKey = () => `${contentType}GroupsCollapsed:${path.value}`;
  const loadCollapsedState = (): Record<string, boolean> => {
    try {
      const stored = localStorage.getItem(getStorageKey());
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  };

  const groupCollapsedState = shallowRef(loadCollapsedState());

  watch(groupCollapsedState, (newState) => {
    try {
      localStorage.setItem(getStorageKey(), JSON.stringify(newState));
    } catch (error) {
      console.warn("Failed to save group collapsed state:", error);
    }
  });

  watch(path, () => {
    groupCollapsedState.value = loadCollapsedState();
  });

  function toggleGroupCollapsed(groupName: string) {
    groupCollapsedState.value = {
      ...groupCollapsedState.value,
      [groupName]: !groupCollapsedState.value[groupName],
    };
  }

  const groupNames = computed(() => Object.keys(instanceModGroupping.value));

  function group(fileNames: string[], customName?: string) {
    const newVal = { ...instanceModGroupping.value };
    const normalizedFileNames = fileNames.map(normalizeModFileName);
    const newGroupName = customName || normalizedFileNames.join(",");
    newVal[newGroupName] = {
      files: normalizedFileNames,
      color: "",
    };
    instanceModGroupping.value = newVal;

    if (!(newGroupName in groupCollapsedState.value)) {
      groupCollapsedState.value = {
        ...groupCollapsedState.value,
        [newGroupName]: true, // true means collapsed
      };
    }
  }

  function addToGroup(fileNames: string[], groupName: string) {
    const newVal = { ...instanceModGroupping.value };
    const normalizedFileNames = fileNames.map(normalizeModFileName);

    const targetGroup = newVal[groupName];
    if (!targetGroup) {
      console.warn(
        `Group "${groupName}" does not exist. Files will not be moved.`
      );
      return;
    }

    for (const group of Object.values(newVal)) {
      group.files = group.files.filter(
        (f) => !normalizedFileNames.includes(normalizeModFileName(f))
      );
    }

    targetGroup.files.push(...normalizedFileNames);
    instanceModGroupping.value = newVal;
  }

  function renameGroup(oldName: string, newName: string) {
    if (oldName === newName) return;
    const newVal = { ...instanceModGroupping.value };
    const group = newVal[oldName];
    if (!group) return;
    delete newVal[oldName];
    newVal[newName] = group;
    instanceModGroupping.value = newVal;

    const collapsedState = groupCollapsedState.value[oldName];
    if (collapsedState !== undefined) {
      const newCollapsedState = { ...groupCollapsedState.value };
      delete newCollapsedState[oldName];
      newCollapsedState[newName] = collapsedState;
      groupCollapsedState.value = newCollapsedState;
    }
  }

  function sort(result: GroupOrProject[]) {
    const groups = result.filter(
      (item) => "projects" in item
    ) as ProjectGroup<T>[];
    const individuals = result.filter(
      (item) => !("projects" in item)
    ) as ProjectEntry<T>[];

    groups.sort((a, b) =>
      a.name.localeCompare(b.name, undefined, {
        numeric: true,
        sensitivity: "base",
      })
    );

    sortFunc(sortBy.value as any, individuals);

    result.length = 0;
    result.push(...groups, ...individuals);
    return result;
  }

  const groupMap = computed(() => {
    const groupMap = {} as Record<string, string>;
    const currentGroup = instanceModGroupping.value;
    for (const [groupName, group] of Object.entries(currentGroup)) {
      for (const file of group.files) {
        groupMap[file] = groupName;
        const normalized = normalizeModFileName(file);
        if (normalized !== file) {
          groupMap[normalized] = groupName;
        }
      }
    }
    return groupMap;
  });

  const localGroupedItems = computed(() => {
    if (!isLocalView.value) return [];
    const result = items.value;
    const resultByGroup = {} as Record<string, ProjectGroup<T>>;
    const ungrouped = [] as ProjectEntry<T>[];
    const _groupMap = groupMap.value;

    for (const i of result) {
      const fileName = i.installed?.[0]?.fileName;
      if (!fileName) continue;

      const normalizedFileName = normalizeModFileName(fileName);
      const group = _groupMap[normalizedFileName];

      if (group) {
        if (!resultByGroup[group]) {
          resultByGroup[group] = {
            name: group,
            projects: [],
            mtime: 0,
          };
        }
        resultByGroup[group].projects.push(i);
        resultByGroup[group].mtime = Math.max(
          resultByGroup[group].mtime,
          i.installed[0].mtime
        );
      } else {
        ungrouped.push(i);
      }
    }

    const sortableEntity: Array<GroupOrProject> = [
      ...Object.values(resultByGroup),
      ...ungrouped,
    ];

    sort(sortableEntity);

    for (const i of sortableEntity) {
      if ("projects" in i) {
        sort(i.projects);
      }
    }

    return sortableEntity;
  });

  function ungroup(groupName: string) {
    const newVal = { ...instanceModGroupping.value };
    const group = newVal[groupName];
    if (!group) return;
    delete newVal[groupName];
    instanceModGroupping.value = markRaw(newVal);

    if (groupName in groupCollapsedState.value) {
      const newCollapsedState = { ...groupCollapsedState.value };
      delete newCollapsedState[groupName];
      groupCollapsedState.value = newCollapsedState;
    }
  }

  function getContextMenuItemsForGroup(
    proj: ProjectEntry<T>,
    showDialog?: (fileNames: string[]) => void
  ) {
    const fileName = proj.installed?.[0]?.fileName;
    if (!fileName) return [];

    const result = [] as ContextMenuItem[];

    if (contentType === "mods") {
      result.push({
        icon: "bookmarks",
        text: t("mod.applyGroupRules"),
        onClick: () => {
          applySharedGroupRules();
        },
      },
      {
        icon: "book",
        text: t("mod.syncGroupRules"),
        onClick: () => {
          syncGroupRules();
        },
      });
    }

    if (Object.values(instanceModGroupping.value).length === 0) {
      result.push({
        icon: "label",
        text: t("mod.group"),
        onClick: () => {
          if (showDialog) {
            showDialog([fileName]);
          } else {
            group([fileName]);
          }
        },
      });
      for (const item of result) {
        item.section = "group";
      }
      return result;
    }

    if (showDialog) {
      result.push({
        icon: "label",
        text: t("mod.group"),
        onClick: () => {
          showDialog([normalizeModFileName(fileName)]);
        },
      });
    } else {
      result.push({
        icon: "label",
        text: t("mod.group"),
        onClick: () => {
          group([normalizeModFileName(fileName)]);
        },
        children: groupNames.value.map((g) => ({
          text: g,
          icon: "",
          onClick: () => {
            const newVal = { ...instanceModGroupping.value };
            const normalizedFileName = normalizeModFileName(fileName);
            for (const group of Object.values(newVal)) {
              group.files = group.files.filter(
                (f) => normalizeModFileName(f) !== normalizedFileName
              );
            }
            const group = newVal[g];
            group.files.push(normalizedFileName);
            instanceModGroupping.value = newVal;
          },
        })),
      });
    }

    if (isInGroup(fileName)) {
      result.push({
        icon: "label_off",
        text: t("mod.ungroup"),
        onClick: () => {
          const newVal = { ...instanceModGroupping.value };
          const normalizedFileName = normalizeModFileName(fileName);
          for (const group of Object.values(newVal)) {
            group.files = group.files.filter(
              (f) => normalizeModFileName(f) !== normalizedFileName
            );
          }
          instanceModGroupping.value = newVal;
        },
      });
    }

    for (const item of result) {
      item.section = "group";
    }
    return result;
  }

  function isInGroup(fileName?: string) {
    if (!fileName) return false;
    return groupMap.value[normalizeModFileName(fileName)] !== undefined;
  }

  function getGroupColor(fileName?: string) {
    if (!fileName) return "";
    const groupName = groupMap.value[normalizeModFileName(fileName)];
    if (!groupName) return "";
    const group = instanceModGroupping.value[groupName];
    if (!group) return "";
    return group.color;
  }

  function computeCurrentGroupRules() {
    const currentRules = {} as Record<string, string[]>;
    const result = items.value;
    for (const mod of result) {
      const file = mod.installed?.[0];
      if (!file) continue;
      const fileName = file.fileName;
      const normalizedFileName = normalizeModFileName(fileName);
      const group = groupMap.value[normalizedFileName];
      const groupRuleId = getGroupRuleId(file);
      if (group) {
        if (!currentRules[group]) {
          currentRules[group] = [];
        }
        if (groupRuleId && !currentRules[group].includes(groupRuleId)) {
          currentRules[group].push(groupRuleId);
        }
      }
    }
    return currentRules;
  }

  async function syncGroupRules() {
    const shared = await getSharedGroupRules();
    const currentRules = computeCurrentGroupRules();

    const instanceModIds = new Set<string>();
    for (const mod of items.value) {
      const file = mod.installed?.[0];
      const groupRuleId = file ? getGroupRuleId(file) : undefined;
      if (groupRuleId) instanceModIds.add(groupRuleId);
    }

    const result = {} as Record<string, string[]>;
    const allGroupNames = new Set([
      ...Object.keys(shared),
      ...Object.keys(currentRules),
    ]);

    for (const name of allGroupNames) {
      const current = currentRules[name] ?? [];
      const existing = shared[name] ?? [];
      const set = new Set<string>(current);
      for (const modId of existing) {
        if (!instanceModIds.has(modId) || current.includes(modId)) {
          set.add(modId);
        }
      }
      if (set.size > 0) {
        result[name] = [...set];
      }
    }

    await updateSharedGroupRules(result, [...allGroupNames]);
  }

  async function applySharedGroupRules() {
    const rules = await getSharedGroupRules();
    const newVal = { ...instanceModGroupping.value };
    const newlyCreatedGroups: string[] = [];

    const modIdToGroup = {} as Record<string, string>;
    for (const [groupName, group] of Object.entries(rules)) {
      for (const modId of group) {
        modIdToGroup[modId] = groupName;
      }
    }

    for (const i of items.value) {
      const file = i.installed?.[0];
      if (!file) continue;
      const modId = getGroupRuleId(file);
      if (!modId) continue;
      const fileName = file.fileName;
      const normalizedFileName = normalizeModFileName(fileName);
      const expectedGroup = modIdToGroup[modId];

      if (expectedGroup) {
        if (!newVal[expectedGroup]) {
          newVal[expectedGroup] = {
            files: [],
            color: "",
          };
          newlyCreatedGroups.push(expectedGroup);
        }
        const group = newVal[expectedGroup];
        if (!group.files.includes(normalizedFileName)) {
          group.files.push(normalizedFileName);
        }
      } else {
        for (const group of Object.values(newVal)) {
          group.files = group.files.filter(
            (f) => normalizeModFileName(f) !== normalizedFileName
          );
        }
      }
    }

    instanceModGroupping.value = newVal;

    if (newlyCreatedGroups.length > 0) {
      const newCollapsedState = { ...groupCollapsedState.value };
      for (const groupName of newlyCreatedGroups) {
        if (!(groupName in newCollapsedState)) {
          newCollapsedState[groupName] = true;
        }
      }
      groupCollapsedState.value = newCollapsedState;
    }
  }

  const groupModCounts = computed(() => {
    const counts = {} as Record<string, number>;
    const _groupMap = groupMap.value;
    
    for (const i of items.value) {
      const fileName = i.installed?.[0]?.fileName;
      if (!fileName) continue;
      
      const normalizedFileName = normalizeModFileName(fileName);
      const groupName = _groupMap[normalizedFileName];
      
      if (groupName) {
        counts[groupName] = (counts[groupName] || 0) + 1;
      }
    }
    
    return counts;
  });

  return {
    isInGroup,
    groups: groupNames,
    groupsRaw: instanceModGroupping,
    groupModCounts,
    syncGroupRules,
    applySharedGroupRules,
    getGroupColor,
    group,
    addToGroup,
    ungroup,
    renameGroup,
    localGroupedItems,
    groupCollapsedState,
    toggleGroupCollapsed,
    getContextMenuItemsForGroup,
  };
}
