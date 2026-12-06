import { Button, Container, Text, Title } from '@mantine/core'
import { Link } from 'react-router'

export default function NotFoundPage() {
  return (
    <Container py="xl">
      <Title order={1}>Страница не найдена</Title>
      <Text my="md">Такого адреса нет. Вернитесь на главную и начните сначала.</Text>
      <Button component={Link} to="/">
        На главную
      </Button>
    </Container>
  )
}
