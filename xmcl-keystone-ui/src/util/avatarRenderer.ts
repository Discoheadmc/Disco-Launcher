export function renderMinecraftPlayerTextHead(textureUrl: string) {
  const canvas = document.createElement('canvas')
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const img = new Image()
  img.crossOrigin = 'anonymous'
  img.src = textureUrl
  return new Promise<string>((resolve, reject) => {
    img.onload = () => {
      canvas.width = 8
      canvas.height = 8
      ctx.drawImage(img, 8, 8, 8, 8, 0, 0, 8, 8)
      ctx.drawImage(img, 40, 8, 8, 8, 0, 0, 8, 8)
      const dataUrl = canvas.toDataURL()
      resolve(dataUrl)
    }
    img.onerror = reject
  })
}
