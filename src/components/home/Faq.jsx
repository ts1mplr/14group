import Accordion from '../Accordion.jsx';

const FAQ = [
  {
    id: 'ho-chieu',
    title: 'Hộ chiếu cần còn hạn bao lâu?',
    content: (
      <p>
        Hộ chiếu phải còn hạn ít nhất 6 tháng tính từ ngày bay. Với vé khứ hồi, thời hạn được tính từ ngày bay chặng về.
        Hệ thống sẽ báo lỗi ngay khi bạn nhập hộ chiếu không đủ hạn.
      </p>
    ),
  },
  {
    id: 'giu-cho',
    title: 'Chỗ của tôi được giữ trong bao lâu?',
    content: (
      <p>
        Sau khi bấm “Giữ chỗ và thanh toán”, chỗ và ghế được giữ trong 15 phút. Quá thời gian này mà chưa thanh toán, đơn
        chuyển sang trạng thái Hết hạn và ghế được trả lại cho hãng.
      </p>
    ),
  },
  {
    id: 'gia-ghe',
    title: 'Giá ghế được tính thế nào?',
    content: (
      <p>
        Giá ghế do hãng quy định theo loại ghế: hàng đầu, cạnh lối thoát hiểm, phía trước hoặc tiêu chuẩn. Hành khách hạng
        Thương gia được chọn ghế miễn phí.
      </p>
    ),
  },
  {
    id: 'huy-ve',
    title: 'Tôi có hủy vé được không?',
    content: (
      <p>
        Việc hủy vé tuân theo điều kiện của hạng giá đã mua. Bạn gửi yêu cầu hủy trong mục “Tra cứu đơn”; nhân viên đại lý
        sẽ kiểm tra và xác nhận trước khi hủy.
      </p>
    ),
  },
  {
    id: 'em-be',
    title: 'Em bé có ghế riêng không?',
    content: (
      <p>
        Em bé dưới 2 tuổi không có ghế riêng mà ngồi cùng người lớn. Mỗi người lớn đi kèm tối đa một em bé. Trẻ em và em bé
        không được ngồi ở hàng ghế cạnh lối thoát hiểm.
      </p>
    ),
  },
];

export default function Faq() {
  return <Accordion items={FAQ} headingLevel={3} />;
}
