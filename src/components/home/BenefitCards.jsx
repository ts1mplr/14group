import { IconCompare, IconSeat, IconTicket } from '../icons/Icons.jsx';

const ITEMS = [
  {
    icon: IconCompare,
    title: 'So sánh nhiều hãng',
    text: 'Vietnam Airlines, Vietjet Air, Bamboo Airways và Vietravel Airlines hiện trên cùng một trang.',
  },
  {
    icon: IconSeat,
    title: 'Chọn ghế, thấy giá từng ghế',
    text: 'Sơ đồ ghế ghi rõ loại ghế và giá, biết tổng tiền trước khi thanh toán.',
  },
  {
    icon: IconTicket,
    title: 'Nhận vé điện tử ngay',
    text: 'Thanh toán xong là có số vé điện tử cho từng hành khách trên từng chặng.',
  },
];

export default function BenefitCards() {
  return (
    <div className="benefits">
      {ITEMS.map(({ icon: Icon, title, text }) => (
        <article className="card benefit" key={title}>
          <span className="benefit__icon">
            <Icon size={22} />
          </span>
          <h3>{title}</h3>
          <p>{text}</p>
        </article>
      ))}
    </div>
  );
}
