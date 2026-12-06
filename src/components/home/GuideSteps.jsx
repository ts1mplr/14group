export const BOOKING_STEPS = [
  { title: 'Tìm chuyến', text: 'Chọn điểm đi, điểm đến, ngày bay và số hành khách.' },
  { title: 'Chọn chuyến', text: 'So sánh chuyến của 4 hãng và chọn một trong 3 hạng giá.' },
  { title: 'Hành khách', text: 'Nhập họ tên không dấu và thông tin hộ chiếu của từng người.' },
  { title: 'Chọn ghế', text: 'Chọn ghế trên sơ đồ, giá từng ghế hiện ngay khi rê chuột hoặc chạm.' },
  { title: 'Thanh toán', text: 'Thanh toán trong 15 phút giữ chỗ, sau khi xác nhận lại giá.' },
  { title: 'Hoàn tất', text: 'Nhận mã đơn, mã đặt chỗ và số vé điện tử của từng hành khách.' },
];

export default function GuideSteps() {
  return (
    <ol className="guide-list">
      {BOOKING_STEPS.map((s) => (
        <li key={s.title}>
          <span>
            <strong>{s.title}:</strong> {s.text}
          </span>
        </li>
      ))}
    </ol>
  );
}
