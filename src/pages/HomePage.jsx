import { useSearchParams } from 'react-router-dom';
import Tabs from '../components/Tabs.jsx';
import HeroMedia from '../components/home/HeroMedia.jsx';
import SearchForm from '../components/home/SearchForm.jsx';
import LookupPanel from '../components/home/LookupPanel.jsx';
import GuideSteps from '../components/home/GuideSteps.jsx';
import BenefitCards from '../components/home/BenefitCards.jsx';
import Faq from '../components/home/Faq.jsx';

// id tab ↔ giá trị ?tab= trên URL
const TABS = [
  { id: 'tim-chuyen', label: 'Tìm chuyến bay' },
  { id: 'tra-cuu', label: 'Tra cứu đơn' },
  { id: 'huong-dan', label: 'Hướng dẫn đặt vé' },
];
const DEFAULT_TAB = 'tim-chuyen';

export default function HomePage() {
  const [params, setParams] = useSearchParams();
  const requested = params.get('tab');
  const active = TABS.some((t) => t.id === requested) ? requested : DEFAULT_TAB;

  function changeTab(id) {
    const next = new URLSearchParams(params);
    if (id === DEFAULT_TAB) next.delete('tab');
    else next.set('tab', id);
    setParams(next, { replace: true });
  }

  function renderPanel(id) {
    if (id === 'tra-cuu') return <LookupPanel initialCode={params.get('ma') || ''} />;
    if (id === 'huong-dan') return <GuideSteps />;
    return <SearchForm />;
  }

  return (
    <>
      <section className="hero" aria-labelledby="hero-title">
        <div className="container hero__inner">
          <div>
            <h1 id="hero-title" className="hero__title">
              Vé máy bay quốc tế của các hãng Việt Nam, so sánh trên một trang
            </h1>
            <p className="hero__lead">
              Tìm chuyến từ Hà Nội, TP. Hồ Chí Minh, Đà Nẵng đi Tokyo, Seoul, Đài Bắc, Singapore và Bangkok. Chọn ghế,
              thanh toán và nhận vé điện tử ngay trên một trang.
            </p>
          </div>
          <HeroMedia />
        </div>
      </section>

      <div className="container home-tabs">
        <div className="card">
          <Tabs tabs={TABS} activeId={active} onChange={changeTab} renderPanel={renderPanel} label="Chức năng chính" />
        </div>
      </div>

      <section className="container section" aria-labelledby="benefits-title">
        <h2 id="benefits-title" className="visually-hidden">
          Lợi ích
        </h2>
        <BenefitCards />
      </section>

      <section className="container section" aria-labelledby="faq-title">
        <h2 id="faq-title" className="section__title">
          Câu hỏi thường gặp
        </h2>
        <Faq />
      </section>
    </>
  );
}
