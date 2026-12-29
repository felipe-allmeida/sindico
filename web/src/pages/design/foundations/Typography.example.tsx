import type { ReactElement } from 'react'
import { useTranslation } from 'react-i18next'
import Box from '@mui/material/Box'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { Column } from '../../../components/design-system/column/Column'
import { ListItem } from '../../../components/design-system/list-item/ListItem'
import { List } from '../../../components/design-system/list/List'
import { Row as LayoutRow } from '../../../components/design-system/row/Row'
import { code, type DesignPlace } from '../../../components/features/design/design'
import { Fact } from '../../../components/features/design/Fact'
import { Piece } from '../../../components/features/design/Piece'

/** Where this sample sits on the reference screen. */
export const place: DesignPlace = { group: 'foundations', order: 20, wide: true }

export function Example(): ReactElement {
  const { t } = useTranslation()
  const sizes = [
    ['poster', 56, t('The opening of the site on a wide screen.')],
    ['hero', 40, t('The greeting of the home.')],
    ['display', 32, t('The name of a screen.')],
    ['headline', 28, t('The name of one item, on its own screen.')],
    ['heading', 22, t('A group of a screen, and a number that stands out.')],
    ['title', 17, t('The name of a card.')],
    ['body1', 15, t('Text. It is the size of everything that asks for none.')],
    ['body2', 14, t('Labels of fields, hints and second lines.')],
    ['caption', 13, t('Dates, tags and what comes with a line.')],
  ] as const
  return (
    <Piece names={t('Typography')} use={t('Two families, three weights and eight sizes with names. A screen never writes a size in pixels.')}>
      <LayoutRow spacing={2}>
        <Column sm={6} stretch>
          <Stack spacing={0.5} sx={{ borderRadius: 1.5, border: 1, borderColor: 'divider', bgcolor: 'background.paper', p: 2 }}>
            <Typography component="span" variant="hero" sx={{ lineHeight: 1 }}>Aa 0123</Typography>
            <Box component="code" sx={code}>hero … title · Space Grotesk</Box>
            <Typography component="span" variant="body2" sx={{ color: 'text.secondary' }}>{t('Titles and numbers that stand out.')}</Typography>
          </Stack>
        </Column>
        <Column sm={6} stretch>
          <Stack spacing={0.5} sx={{ borderRadius: 1.5, border: 1, borderColor: 'divider', bgcolor: 'background.paper', p: 2 }}>
            <Typography component="span" variant="hero" sx={{ fontFamily: 'inherit', fontWeight: 400, lineHeight: 1 }}>Aa 0123</Typography>
            <Box component="code" sx={code}>body1 … caption · Inter</Box>
            <Typography component="span" variant="body2" sx={{ color: 'text.secondary' }}>{t('Everything else. It is the family of a text that asks for none.')}</Typography>
          </Stack>
        </Column>
      </LayoutRow>
      <List dividers>
        {sizes.map(([name, px, use]) => (
          <ListItem key={name}><Box sx={{ display: 'flex', flexWrap: 'wrap', alignItems: 'baseline', columnGap: 2, rowGap: 0.5 }}>
            <Box component="code" sx={{ ...code, width: 144, flex: 'none' }}>{name} · {px}</Box>
            <Typography component="span" variant={name} noWrap sx={{ minWidth: 0, flex: '1 1 224px', lineHeight: 1.25 }}>{t('Building management')}</Typography>
            <Typography component="span" variant="body2" sx={{ width: { xs: '100%', xl: 256 }, color: 'text.secondary' }}>{use}</Typography>
          </Box></ListItem>
        ))}
      </List>
      <List dividers>
        <Fact name="fontWeight 400"><Box component="span" sx={{ typography: 'body1', color: 'text.primary' }}>{t('Text.')}</Box></Fact>
        <Fact name="fontWeight 600"><Box component="span" sx={{ typography: 'body1', fontWeight: 600, color: 'text.primary' }}>{t('Labels, buttons and what stands out in a line.')}</Box></Fact>
        <Fact name="fontWeight 700"><Box component="span" sx={{ typography: 'body1', fontWeight: 700, color: 'text.primary' }}>{t('Titles and names of cards.')}</Box></Fact>
        <Fact name="lineHeight 1.45">{t('The line of a text.')}</Fact>
        <Fact name="lineHeight 1.25">{t('The line of a title, which may break in two.')}</Fact>
        <Fact name="lineHeight 1">{t('The line of a number that stands alone.')}</Fact>
      </List>
    </Piece>
  )
}
