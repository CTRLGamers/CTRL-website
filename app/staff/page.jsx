import Site, { meta } from '../site'
export const dynamic = 'force-dynamic'
export const generateMetadata = () => meta('staff')
export default function Page() {
  return <Site page="staff" />
}
