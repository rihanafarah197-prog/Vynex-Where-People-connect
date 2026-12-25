import BrandPanel from './BrandPanel.jsx';
export default function AuthLayout({ children }) {
  return <main className="auth-shell"><BrandPanel /><section className="form-side">{children}</section></main>;
}
