import Site, { meta } from '../site'
export const dynamic = 'force-dynamic'
export const generateMetadata = () => meta('policies')
export default function Page() {
  return <Site page="policies" />
}
