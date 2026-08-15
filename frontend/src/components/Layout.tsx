import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function NavItem({ to, children }: { to: string; children: React.ReactNode }) {
  return (
    <NavLink
      to={to}
      className={({ isActive }) =>
        `rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
          isActive ? "bg-indigo-600 text-white" : "text-slate-600 hover:bg-indigo-50 hover:text-indigo-700"
        }`
      }
    >
      {children}
    </NavLink>
  );
}

export function Layout() {
  const { user, logout, hasRole } = useAuth();

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="sticky top-0 z-20 border-b border-slate-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-6">
            <NavLink to="/" className="flex items-center gap-2 text-lg font-bold text-indigo-700">
              <span className="grid h-8 w-8 place-items-center rounded-lg bg-indigo-600 text-white">E</span>
              EventPlatform
            </NavLink>
            <nav className="hidden items-center gap-1 sm:flex">
              <NavItem to="/">Eventos</NavItem>
              {hasRole("CUSTOMER") && <NavItem to="/my-tickets">Meus Ingressos</NavItem>}
              {hasRole("ORGANIZER") && (
                <>
                  <NavItem to="/organizer/dashboard">Dashboard</NavItem>
                  <NavItem to="/organizer/events">Meus Eventos</NavItem>
                  <NavItem to="/organizer/events/new">Criar Evento</NavItem>
                </>
              )}
              {hasRole("GATE") && <NavItem to="/gate">Portaria</NavItem>}
            </nav>
          </div>
          <div className="flex items-center gap-3">
            {user ? (
              <>
                <span className="hidden text-sm text-slate-500 sm:inline">
                  {user.username ?? user.email}
                </span>
                <button
                  onClick={logout}
                  className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-100"
                >
                  Sair
                </button>
              </>
            ) : (
              <NavLink
                to="/login"
                className="rounded-lg bg-indigo-600 px-4 py-1.5 text-sm font-medium text-white transition-colors hover:bg-indigo-700"
              >
                Entrar
              </NavLink>
            )}
          </div>
        </div>
        <nav className="flex items-center gap-1 overflow-x-auto border-t border-slate-100 px-4 py-2 sm:hidden">
          <NavItem to="/">Eventos</NavItem>
          {hasRole("CUSTOMER") && <NavItem to="/my-tickets">Meus Ingressos</NavItem>}
          {hasRole("ORGANIZER") && (
            <>
              <NavItem to="/organizer/dashboard">Dashboard</NavItem>
              <NavItem to="/organizer/events">Meus Eventos</NavItem>
              <NavItem to="/organizer/events/new">Criar</NavItem>
            </>
          )}
          {hasRole("GATE") && <NavItem to="/gate">Portaria</NavItem>}
        </nav>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-white py-6 text-center text-sm text-slate-400">
        EventPlatform &copy; {new Date().getFullYear()} — desafio elite dev
      </footer>
    </div>
  );
}
