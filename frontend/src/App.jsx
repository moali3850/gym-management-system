import { Navigate, Route, Routes } from 'react-router-dom';
import AppLayout from './components/layout/AppLayout.jsx';
import ProtectedRoute from './components/layout/ProtectedRoute.jsx';
import { useAuth } from './contexts/AuthContext.jsx';
import { PageSpinner } from './components/common/Feedback.jsx';
import Login from './pages/auth/Login.jsx';
import Register from './pages/auth/Register.jsx';
import { ForgotPassword, ResetPassword } from './pages/auth/PasswordPages.jsx';
import Dashboard from './pages/dashboard/Dashboard.jsx';
import MembersPage from './pages/members/MembersPage.jsx';
import MemberDetail from './pages/members/MemberDetail.jsx';
import TrainersPage from './pages/trainers/TrainersPage.jsx';
import TrainerDetail from './pages/trainers/TrainerDetail.jsx';
import PlansPage from './pages/subscriptions/PlansPage.jsx';
import SubscriptionsPage from './pages/subscriptions/SubscriptionsPage.jsx';
import DiscountsPage from './pages/subscriptions/DiscountsPage.jsx';
import PaymentsPage from './pages/payments/PaymentsPage.jsx';
import AttendancePage from './pages/attendance/AttendancePage.jsx';
import ClassesPage from './pages/classes/ClassesPage.jsx';
import EquipmentPage from './pages/equipment/EquipmentPage.jsx';
import ReportsPage from './pages/reports/ReportsPage.jsx';
import ProfilePage from './pages/settings/ProfilePage.jsx';
import UsersPage from './pages/settings/UsersPage.jsx';
import ActivityLogPage from './pages/settings/ActivityLogPage.jsx';
import NotificationsPage from './pages/notifications/NotificationsPage.jsx';
import NotFound from './pages/NotFound.jsx';
import AIAssistantPage from './pages/ai/AIAssistantPage.jsx';

const Guard = ({ perm, children }) => <ProtectedRoute perm={perm}>{children}</ProtectedRoute>;

export default function App() {
  const { user, loading } = useAuth();
  if (loading) return <PageSpinner />;
  return (
    <Routes>
      <Route path="/login" element={user ? <Navigate to="/" replace /> : <Login />} />
      <Route path="/register" element={user ? <Navigate to="/" replace /> : <Register />} />
      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />

      <Route element={<Guard><AppLayout /></Guard>}>
        <Route index element={<Dashboard />} />
        <Route path="members" element={<Guard perm={['members:write', 'trainers:read']}><MembersPage /></Guard>} />
        <Route path="members/:id" element={<Guard perm={['members:read']}><MemberDetail /></Guard>} />
        <Route path="trainers" element={<Guard perm={['trainers:read']}><TrainersPage /></Guard>} />
        <Route path="trainers/:id" element={<Guard perm={['trainers:read']}><TrainerDetail /></Guard>} />
        <Route path="plans" element={<Guard perm={['plans:read']}><PlansPage /></Guard>} />
        <Route path="subscriptions" element={<Guard perm={['subscriptions:read']}><SubscriptionsPage /></Guard>} />
        <Route path="discounts" element={<Guard perm={['discounts:read']}><DiscountsPage /></Guard>} />
        <Route path="payments" element={<Guard perm={['payments:read']}><PaymentsPage /></Guard>} />
        <Route path="attendance" element={<Guard perm={['attendance:read']}><AttendancePage /></Guard>} />
        <Route path="classes" element={<Guard perm={['classes:read']}><ClassesPage /></Guard>} />
        <Route path="equipment" element={<Guard perm={['equipment:read']}><EquipmentPage /></Guard>} />
        <Route path="reports" element={<Guard perm={['reports:view']}><ReportsPage /></Guard>} />
        <Route path="users" element={<Guard perm={['users:read']}><UsersPage /></Guard>} />
        <Route path="activity" element={<Guard perm={['activity:read']}><ActivityLogPage /></Guard>} />
        <Route path="notifications" element={<NotificationsPage />} />
        <Route path="ai-assistant" element={<AIAssistantPage />} />
        <Route path="profile" element={<ProfilePage />} />
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  );
}
