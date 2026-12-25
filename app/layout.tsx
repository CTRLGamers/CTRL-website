import './globals.css'
export const metadata = {
  title: 'CTRL | Gaming Café & Co-working Space in Sarjapura, Bengaluru',
  description:
    'Book a Pro PC, PlayStation 5, racing simulator or co-working desk at CTRL in Sarjapura. Explore Coco Café, opening events and CTRL Coins.',
  icons: { icon: '/media/ctrl.svg' },
}
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN">
      <body>{children}</body>
    </html>
  )
}
