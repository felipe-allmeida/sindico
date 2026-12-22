import Box from '@mui/material/Box'
import Typography from '@mui/material/Typography'
import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import { Icon } from '../../components/design-system/icon/Icon'
import { decisionPoints, type Topic } from '../content'
import { GoodMark } from '../GoodMark'
import { Person, type PersonLook } from '../Person'
import { comesIn, lightsUp } from '../turns'
import { LandingSection } from './LandingSection'

const audience: PersonLook[] = [
  { shirt: 'violet', skin: 8, hair: 'short', beard: true }, { shirt: 'cyan', skin: 62, hair: 'curly' }, { shirt: 'blue', skin: 26, hair: 'grey', jacket: true }, { shirt: 'orange', skin: 90, hair: 'short' },
  { shirt: 'cyan', skin: 15, hair: 'bob' }, { shirt: 'violet', skin: 45, hair: 'grey' }, { shirt: 'blue', skin: 75, hair: 'long', jacket: true }, { shirt: 'orange', skin: 20, hair: 'short' },
]

/** An assembly of the building looking at what changes and what goes on as it is, for who takes the idea to the others. */
export function AssemblySection(): ReactElement {
  const { t } = useTranslation()
  const { changes, stays } = decisionPoints()
  return (
    <LandingSection dark id="decision" title={t('Ready to take to the assembly.')} aside={t('What changes in the building and what goes on as it is.')}>
      <Box sx={{ maxWidth: 1040, mx: 'auto', width: '100%' }}>
        <Box sx={{ p: 0.5, borderRadius: 2, background: 'linear-gradient(135deg, var(--mui-palette-accent-cyan-glow), var(--mui-palette-accent-blue-glow), var(--mui-palette-accent-violet-glow))' }}>
          <Box sx={{ display: 'grid', gridTemplateColumns: { md: 'repeat(2, minmax(0, 1fr))' }, borderRadius: 1.5, overflow: 'hidden', color: 'text.primary' }}>
            <Slide title={t('What changes')} topics={changes} changed />
            <Slide title={t('What stays the same')} topics={stays} />
          </Box>
        </Box>
        <Box aria-hidden sx={{ width: 4, height: 28, mx: 'auto', bgcolor: 'accent.blue.glow' }} />
        <Box aria-hidden sx={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', columnGap: { xs: 2, md: 4 }, rowGap: 1 }}>
          {audience.map((look, index) => (
            <Box key={index} sx={{ display: { xs: index < 4 ? 'grid' : 'none', md: 'grid' }, justifyItems: 'center', gap: 0.75 }}>
              <Box sx={comesIn((index * 3) % 8 / 2, 4)}><GoodMark /></Box>
              <Person look={look} />
            </Box>
          ))}
        </Box>
      </Box>
    </LandingSection>
  )
}

function Slide({ title, topics, changed }: { title: string; topics: Topic[]; changed?: boolean }): ReactElement {
  return (
    <Box sx={{ p: { xs: 2.5, md: 4 }, bgcolor: changed ? 'background.paper' : 'primary.soft' }}>
      <Typography variant="headline" component="h3" sx={{ mb: 2.5, fontWeight: 500 }}>{title}</Typography>
      <Box component="ul" role="list" sx={{ display: 'grid', gap: 1.5 }}>
        {topics.map((topic, turn) => (
          <Box key={topic.title} component="li" sx={{ display: 'grid', gridTemplateColumns: '24px 1fr', gap: 1.5, p: 1, borderRadius: 1, ...(changed && lightsUp(turn, topics.length)) }}>
            {changed ? <GoodMark /> : <Icon name="Shield" size={24} />}
            <Box>
              <Typography variant="title" component="p">{topic.title}</Typography>
              <Typography color="text.secondary">{topic.text}</Typography>
            </Box>
          </Box>
        ))}
      </Box>
    </Box>
  )
}
