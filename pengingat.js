// Dijalankan oleh service worker. Isi lengkapnya dibaca dari perangkat ini, termasuk kalau ada beberapa di waktu yang sama.
// Kalau kode ini tidak sempat jalan, iPhone menampilkan sendiri isi yang ikut terkirim (lihat messagesFor di remind.ts).
const LACI = 'pengingat'
const TELAT = 6 * 60 * 60 * 1000

async function tampilkan() {
  let kini = []
  try {
    const laci = await caches.open(LACI)
    await laci.put('./pengingat-tiba', new Response(String(Date.now())))
    const baca = async (nama, kosong) => ((await laci.match(nama)) ? (await laci.match(nama)).json() : kosong)
    const { at: terakhir = 0, isi = [] } = await baca('./pengingat-terakhir', {})
    const sekarang = Date.now()
    kini = (await baca('./pengingat-daftar', [])).filter((r) => r.at > terakhir && r.at > sekarang - TELAT && r.at <= sekarang + 30000)
    if (kini.length) await laci.put('./pengingat-terakhir', new Response(JSON.stringify({ at: Math.max(...kini.map((r) => r.at)), isi: kini })))
    // Kiriman yang sama kadang datang dua kali. Notif tadi ditimpa dengan tag yang sama, bukan ditambah.
    else if (terakhir > sekarang - TELAT) kini = isi
  } catch {
    // Tetap tampilkan pengingat umum di bawah.
  }
  // iPhone mencabut izin kalau kiriman datang tanpa notif, jadi selalu ada yang tampil.
  if (!kini.length) kini = [{ at: 0, title: 'PARE OS', body: 'Ada pengingat. Buka planner untuk melihatnya.', url: '#overview' }]
  await Promise.all(kini.map((r) => self.registration.showNotification(r.title, { body: r.body, icon: 'icon-192.png', tag: r.at + r.title, data: r.url })))
}
self.addEventListener('push', (e) => e.waitUntil(tampilkan()))

self.addEventListener('notificationclick', (e) => {
  e.notification.close()
  const tujuan = e.notification.data || '#overview'
  e.waitUntil(
    (async () => {
      const [layar] = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      if (!layar) return self.clients.openWindow(self.registration.scope + tujuan)
      layar.postMessage({ buka: tujuan })
      return layar.focus()
    })(),
  )
})
