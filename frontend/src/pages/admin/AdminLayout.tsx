import { Container, Group, Anchor } from '@mantine/core'
import { NavLink, Outlet } from 'react-router'

export default function AdminLayout() {
  return (
    <Container py="xl">
      <nav aria-label="Админка">
        <Group mb="lg">
          <Anchor component={NavLink} to="/admin" end>
            Записи
          </Anchor>
          <Anchor component={NavLink} to="/admin/event-types">
            Типы встреч
          </Anchor>
        </Group>
      </nav>
      <Outlet />
    </Container>
  )
}
