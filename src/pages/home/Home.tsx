import Divider from '../../components/Divider';
import Footer from '../../components/Footer';
import Header from '../../components/Header';
import Hero from './Hero';
import { About, LastGala, Members, Winners } from './Sections';

const BRAND = 'var(--brand)';
const MIST = '#eaeaea';

export default function Home() {
  return (
    <>
      <Header />
      <main>
        <Hero />
        <Divider from={BRAND} to={MIST} />
        <About />
        <Divider from={MIST} to={BRAND} />
        <Members />
        <Divider from={BRAND} to={MIST} />
        <LastGala />
        <Divider from={MIST} to={BRAND} />
        <Winners />
      </main>
      <Footer />
    </>
  );
}
