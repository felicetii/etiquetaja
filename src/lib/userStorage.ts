const PREFIX = 'etiquetaja:v1'

export function userStorage(userId: string) {
  if (!userId) throw new Error('Identificador de usuário ausente.')
  const key = (name: string) => `${PREFIX}:${encodeURIComponent(userId)}:${name}`
  return {
    get(name: string): string | null {
      try { return localStorage.getItem(key(name)) } catch { return null }
    },
    set(name: string, value: string): boolean {
      try { localStorage.setItem(key(name), value); return true } catch { return false }
    },
    remove(name: string): void {
      try { localStorage.removeItem(key(name)) } catch { /* storage may be unavailable */ }
    },
  }
}
