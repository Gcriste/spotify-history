'use client'

import { Container } from '@/components/common'
import ArtistsView from '@/components/artists/artists-view'
import HeroStats from '@/components/highlights/hero-stats'

const HomePage = () => (
  <Container
    title="Spotify History"
    subtitle="Top artists from the Last.fm global, country and genre charts"
  >
    <HeroStats />
    <ArtistsView />
  </Container>
)

export default HomePage
