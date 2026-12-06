import { Button, Container, List, Text, Title } from '@mantine/core'
import { Link } from 'react-router'

export default function HomePage() {
  return (
    <Container py="xl">
      <Title order={1}>Календарь звонков</Title>
      <Text my="md">
        Выберите тип встречи, подходящее время и подтвердите запись. Встречи длятся 15 или 30
        минут.
      </Text>
      <Title order={2} size="h3">
        Как это работает
      </Title>
      <List type="ordered" my="md">
        <List.Item>Выберите тип встречи: 15 и 30 минут.</List.Item>
        <List.Item>Выберите свободное время в календаре.</List.Item>
        <List.Item>Укажите имя и email и подтвердите запись.</List.Item>
      </List>
      <Button component={Link} to="/book">
        Записаться
      </Button>
    </Container>
  )
}
