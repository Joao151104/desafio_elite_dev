import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { RequireAuth, RequireRole } from "./components/RequireAuth";
import { LoginPage } from "./pages/LoginPage";
import { EventsListPage } from "./pages/EventsListPage";
import { EventDetailPage } from "./pages/EventDetailPage";
import { CheckoutPage } from "./pages/CheckoutPage";
import { MyTicketsPage } from "./pages/MyTicketsPage";
import { TicketDetailPage } from "./pages/TicketDetailPage";
import { SharedTicketPage } from "./pages/SharedTicketPage";
import { GatePage } from "./pages/GatePage";
import { OrganizerEventsPage } from "./pages/OrganizerEventsPage";
import { CreateEventPage } from "./pages/CreateEventPage";
import { EditEventPage } from "./pages/EditEventPage";
import { OrganizerDashboardPage } from "./pages/OrganizerDashboardPage";
import { EventStatsPage } from "./pages/EventStatsPage";
import { AccessDeniedPage } from "./pages/AccessDeniedPage";
import { NotFoundPage } from "./pages/NotFoundPage";

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/shared/:token" element={<SharedTicketPage />} />
        <Route element={<Layout />}>
          <Route path="/" element={<EventsListPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/events/:id" element={<EventDetailPage />} />
          <Route
            path="/checkout/:reservationId"
            element={
              <RequireAuth>
                <CheckoutPage />
              </RequireAuth>
            }
          />
          <Route
            path="/my-tickets"
            element={
              <RequireRole role="CUSTOMER">
                <MyTicketsPage />
              </RequireRole>
            }
          />
          <Route
            path="/my-tickets/:id"
            element={
              <RequireRole role="CUSTOMER">
                <TicketDetailPage />
              </RequireRole>
            }
          />
          <Route
            path="/gate"
            element={
              <RequireRole role="GATE">
                <GatePage />
              </RequireRole>
            }
          />
          <Route
            path="/organizer/events"
            element={
              <RequireRole role="ORGANIZER">
                <OrganizerEventsPage />
              </RequireRole>
            }
          />
          <Route
            path="/organizer/events/new"
            element={
              <RequireRole role="ORGANIZER">
                <CreateEventPage />
              </RequireRole>
            }
          />
          <Route
            path="/organizer/events/:id/edit"
            element={
              <RequireRole role="ORGANIZER">
                <EditEventPage />
              </RequireRole>
            }
          />
          <Route
            path="/organizer/dashboard"
            element={
              <RequireRole role="ORGANIZER">
                <OrganizerDashboardPage />
              </RequireRole>
            }
          />
          <Route
            path="/organizer/events/:id/stats"
            element={
              <RequireRole role="ORGANIZER">
                <EventStatsPage />
              </RequireRole>
            }
          />
          <Route path="/acesso-negado" element={<AccessDeniedPage />} />
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}

export default App;
