const token = location.hash.slice(1)
const destination = new URLSearchParams(location.search).get('arcade') === '1' ? '/' : '/combat'
document.querySelector('a').href = destination
history.replaceState(null, '', location.pathname)
const go = document.querySelector('button')
if (!token) location.replace(destination + '?magic=invalid')
go.onclick = async () => {
  go.disabled = true
  try {
    const response = await fetch('/api/auth/magic-link/verify', {
      method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify({token}),
      signal: AbortSignal.timeout(12000)
    })
    if (response.status === 400) return location.replace(destination + '?magic=invalid')
    if (!response.ok || !(await response.json()).user) throw new Error()
    sessionStorage.removeItem('comic-games.room')
    location.replace(destination)
  } catch {
    document.querySelector('#status').textContent = 'Could not confirm sign-in. Try again or request a new link.'
    go.disabled = false
  }
}
