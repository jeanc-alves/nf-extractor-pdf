import { Link } from '@adonisjs/inertia/react'
import { FileCheck2 } from 'lucide-react'

export default function Logo({ size = 26 }: { size?: number }) {
  return (
    <Link route="home" aria-label="NF Extractor" className="brand">
      <span className="brand__mark" style={{ width: size + 4, height: size + 4 }}>
        <FileCheck2 size={Math.round(size * 0.62)} strokeWidth={2.2} />
      </span>
      <span>
        NF <span className="brand__sub">Extractor</span>
      </span>
    </Link>
  )
}
