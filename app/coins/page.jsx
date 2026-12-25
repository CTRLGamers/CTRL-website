import Site, { meta } from '../site'
export const dynamic = 'force-dynamic'
export const generateMetadata = () => meta('coins')
export default function Page() {
  return <Site page="coins" />
}
