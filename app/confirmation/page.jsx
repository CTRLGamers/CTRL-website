import Site, { meta } from '../site'
export const dynamic = 'force-dynamic'
export const generateMetadata = () => meta('confirmation')
export default function Page() {
  return <Site page="confirmation" />
}
