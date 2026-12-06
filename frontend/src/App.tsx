import { Route, Routes } from 'react-router'
import BookConfirmedPage from './pages/BookConfirmedPage'
import BookPage from './pages/BookPage'
import AdminBookingsPage from './pages/admin/AdminBookingsPage'
import AdminEventTypesPage from './pages/admin/AdminEventTypesPage'
import AdminLayout from './pages/admin/AdminLayout'
import CatalogPage from './pages/CatalogPage'
import HomePage from './pages/HomePage'
import NotFoundPage from './pages/NotFoundPage'

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<HomePage />} />
      <Route path="/book" element={<CatalogPage />} />
      <Route path="/book/:id" element={<BookPage />} />
      <Route path="/book/:id/confirmed" element={<BookConfirmedPage />} />
      <Route path="/admin" element={<AdminLayout />}>
        <Route index element={<AdminBookingsPage />} />
        <Route path="event-types" element={<AdminEventTypesPage />} />
      </Route>
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
