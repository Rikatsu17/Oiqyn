import { Link } from 'react-router'

export function Brand({ to = '/' }: { to?: string }) {
  return (
    <Link className="brand" to={to}>
      Oiqyn<span className="sr"> на главную</span>
    </Link>
  )
}
