// What a phone uses when someone adds the site to their home screen
export default function manifest() {
  return {
    name: 'iRehabCare',
    short_name: 'iRehabCare',
    description: 'Find verified audiologists and speech-language pathologists',
    start_url: '/',
    display: 'standalone',
    background_color: '#F5F7FB',
    theme_color: '#285AE8',
    icons: [
      { src: '/brand/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/brand/icon-512.png', sizes: '512x512', type: 'image/png' },
    ],
  }
}
