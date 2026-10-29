'use client'

import { Container } from '@/components/common'
import ArtistsTable from '@/components/artists/artists-table'
import HeroStats from '@/components/highlights/hero-stats'

const HomePage = () => (
  <Container
    title="Spotify History"
    subtitle="Top artists from the Last.fm global, country and genre charts"
  >
    <HeroStats />
    <ArtistsTable />
  </Container>
)

export default HomePage
