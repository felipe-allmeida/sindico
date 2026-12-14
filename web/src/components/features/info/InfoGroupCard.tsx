import type { ReactElement } from 'react'
import Box from '@mui/material/Box'
import { useTranslation } from 'react-i18next'
import type { BuildingInfo } from '../../../api/types'
import { Card } from '../../design-system/card/Card'
import { List } from '../../design-system/list/List'
import { ListItem } from '../../design-system/list-item/ListItem'
import { infoTopics } from '../../../lib/infoTopics'
import { TopicForm } from './TopicForm'
import { Shown } from './Shown'

type InfoGroupCardProps = {
  group: string
  topics: (typeof infoTopics)[number][]
  writes: boolean
  byTopic: Map<string, BuildingInfo>
}

export function InfoGroupCard({ group, topics, writes, byTopic }: InfoGroupCardProps): ReactElement {
  const { t } = useTranslation()

  return (
    <div><Card title={t(group)}>
      <List dividers>
        {topics.map((topic) => (
          <ListItem key={topic.key}><Box>
            {writes ? <TopicForm topic={topic} saved={byTopic.get(topic.key)} /> : <Shown title={t(topic.title)} text={byTopic.get(topic.key)?.text ?? ''} />}
          </Box></ListItem>
        ))}
      </List>
    </Card></div>
  )
}
