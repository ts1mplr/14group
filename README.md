# 14Group – Đặt vé máy bay quốc tế qua đại lý

Website đặt vé máy bay quốc tế cho đại lý vé, làm cho đồ án môn **Phân tích thiết kế hệ thống**.
Ứng dụng chạy hoàn toàn trên trình duyệt: **không có backend, không có database**. Dữ liệu hãng bay,
thanh toán và email đều là giả lập; đơn đặt vé lưu trong `localStorage` của trình duyệt.

> Bản demo cho đồ án – mọi dữ liệu là dữ liệu mẫu.

- **Khách hàng:** tìm chuyến của 4 hãng (Vietnam Airlines, Vietjet Air, Bamboo Airways, Vietravel Airlines),
  một chiều hoặc khứ hồi → nhập hành khách → chọn ghế → thanh toán trong 15 phút giữ chỗ → nhận số vé điện tử.
  Tra cứu đơn và gửi yêu cầu hủy ngay ở Trang chủ.
- **Nhân viên đại lý:** xử lý đơn lỗi xuất vé, xác nhận hoặc từ chối yêu cầu hủy, nhắc thanh toán.
- **Quản lý:** thêm quyền đổi phí dịch vụ theo hãng, bật/tắt hãng bay, khóa/mở khóa tài khoản nhân viên.

## Mục lục

1. [Chạy trên máy](#1-chạy-trên-máy)
2. [Deploy](#2-deploy)
3. [Tài khoản demo](#3-tài-khoản-demo)
4. [Panel giả lập lỗi](#4-panel-giả-lập-lỗi)
5. [Kiến trúc và ánh xạ thư mục](#5-kiến-trúc-và-ánh-xạ-thư-mục)
6. [Quy tắc nghiệp vụ và trạng thái](#6-quy-tắc-nghiệp-vụ-và-trạng-thái)
7. [Kiểm thử](#7-kiểm-thử)
8. [Các trang (routes)](#8-các-trang-routes)
9. [Ngoài phạm vi bản này](#9-ngoài-phạm-vi-bản-này)

---

## 1. Chạy trên máy

Cần **Node.js 22.12 trở lên** (Vitest yêu cầu; đã thử với Node 22.23).

```bash
npm install
```

```bash
npm run dev
```

Mở địa chỉ Vite in ra (thường là http://localhost:5173). Khi chạy `dev`, panel giả lập lỗi luôn hiện.

Các lệnh khác:

| Lệnh | Việc làm |
|---|---|
| `npm run build` | Build bản chạy thật vào thư mục `dist/` |
| `npm run preview` | Chạy thử bản build ở http://localhost:4173 |
| `npm test` | Chạy toàn bộ unit test và test tích hợp (Vitest) |
| `npm run lint:deps` | Kiểm tra quy tắc phụ thuộc giữa các tầng (xem [mục 5](#5-kiến-trúc-và-ánh-xạ-thư-mục)) |

**Xóa dữ liệu demo:** dùng nút "Đặt lại dữ liệu demo" trong panel giả lập lỗi, hoặc xóa `localStorage` của trang
trong DevTools. Lần mở sau, 8 đơn mẫu đủ các trạng thái được nạp lại.

## 2. Deploy

`vite.config.js` đặt `base: './'` và ứng dụng dùng `HashRouter` (đường dẫn dạng `/#/ket-qua`), nên **cùng một bản build**
chạy được ở thư mục con của GitHub Pages lẫn tên miền gốc của Vercel, không cần cấu hình rewrite.

### GitHub Pages (tự động bằng GitHub Actions)

Repo có sẵn workflow `.github/workflows/deploy-pages.yml`: mỗi lần có commit vào `main`, workflow chạy test,
kiểm tra phụ thuộc, build rồi đưa `dist/` lên GitHub Pages.

Chỉ cần bật một lần:

1. Vào repo trên GitHub → **Settings** → **Pages**.
2. Mục **Build and deployment** → **Source**: chọn **GitHub Actions**.
3. Gộp một commit vào `main` (hoặc vào tab **Actions** → *Deploy GitHub Pages* → **Run workflow**).

Trang sẽ ở dạng `https://<tên-tài-khoản>.github.io/flight-booking-agency/`.

Ngoài ra workflow `.github/workflows/ci.yml` chạy test, kiểm tra phụ thuộc và build cho mọi pull request.

### Vercel

1. Vào https://vercel.com → **Add New** → **Project** → chọn repo này.
2. Vercel tự nhận ra Vite: *Build Command* `npm run build`, *Output Directory* `dist`. Giữ nguyên và bấm **Deploy**.

### Host tĩnh bất kỳ

Chạy `npm run build` rồi đưa toàn bộ thư mục `dist/` lên (Netlify, Firebase Hosting, một thư mục trên máy chủ…).

## 3. Tài khoản demo

Trang đăng nhập nhân viên: **Trang chủ → "Dành cho nhân viên"** (hoặc `/#/admin/login`).

| Vai trò | Email | Mật khẩu | Thấy được |
|---|---|---|---|
| Quản lý | `quanly@daily.vn` | `demo123` | Đơn đặt vé, Phí dịch vụ, Hãng và sân bay, Tài khoản nhân viên |
| Nhân viên | `nhanvien@daily.vn` | `demo123` | Đơn đặt vé |
| Nhân viên (đã khóa) | `levanan@daily.vn` | `demo123` | Không đăng nhập được cho tới khi Quản lý mở khóa |

> Mật khẩu được so sánh ngay trên trình duyệt và tài khoản demo hiện công khai trên trang đăng nhập.
> Đây chỉ là cách làm cho bản demo không có máy chủ, **không dùng cho hệ thống thật**.

**Đơn mẫu để tra cứu:** mở tab "Tra cứu đơn" ở Trang chủ, nhập mã đơn và email của đơn. Danh sách mã đơn có ở
trang quản trị → Đơn đặt vé. Mã đơn có dạng `DL-<mã hãng>-<yyddmm>-<số thứ tự>`, ví dụ `DL-VJ-260612-00001` là đơn
Vietjet Air đặt ngày 06/12/2026.

## 4. Panel giả lập lỗi

Panel dùng để demo và chạy các kịch bản lỗi trong báo cáo. Nó **không phải chức năng của khách hay nhân viên**.

**Cách bật:**

- Khi chạy `npm run dev`: luôn hiện.
- Trên bản build/bản đã deploy: thêm `?debug=1` vào địa chỉ, ví dụ `https://…/flight-booking-agency/?debug=1`.
  Panel được ghi nhớ đến khi đóng tab.

Nút **"Giả lập lỗi"** nằm ở góc dưới bên trái (trên điện thoại là tab nhỏ ở mép trái). Số trên nút là số công tắc đang bật.

| Công tắc | Loại | Tác dụng | Kịch bản |
|---|---|---|---|
| Hãng VU không phản hồi (timeout) | Bật đến khi tắt | Vietravel Airlines không trả kết quả tìm kiếm trong 5 giây; trang kết quả vẫn hiện 3 hãng còn lại | TC02 |
| Giữ chỗ trả `SEAT_TAKEN` | Một lần | Lần giữ chỗ tiếp theo: ghế đầu tiên khách chọn vừa bị người khác lấy, khách phải chọn lại | TC07 |
| Reprice trả giá cao hơn 300.000 ₫ | Một lần | Lần xác nhận giá tiếp theo ở bước thanh toán: giá tăng, chỉ thu tiền khi khách đồng ý | TC10 |
| Xuất vé trả `ISSUE_FAILED` | Một lần | Lần xuất vé tiếp theo lỗi, đơn chuyển Cần xử lý cho nhân viên | TC11, TC12 |
| Rút thời hạn giữ chỗ còn 30 giây | Bật đến khi tắt | Các lần giữ chỗ mới chỉ được giữ 30 giây thay vì 15 phút | TC09 |

Lỗi **"một lần"** tự tắt ngay sau khi xảy ra. Nút **"Đặt lại dữ liệu demo"** xóa mọi đơn, phí dịch vụ, trạng thái hãng,
tài khoản đã khóa, tắt mọi công tắc và nạp lại 8 đơn mẫu.

## 5. Kiến trúc và ánh xạ thư mục

```
UI (pages, components, context)
        │  chỉ gọi
        ▼
services  ──►  domain   (quy tắc nghiệp vụ thuần, không phụ thuộc gì)
        │
        ├──►  gateways (AirlineGateway + 4 mock adapter, thanh toán, thông báo)
        └──►  store    (bookingStore: bộ nhớ + localStorage)
```

**Quy tắc phụ thuộc:** pages → services → domain / gateways / store. Trang và component **không** được gọi thẳng
gateway, store, domain hay data. Lệnh `npm run lint:deps` (`scripts/check-deps.mjs`) kiểm tra điều này và báo lỗi
nếu vi phạm; workflow CI cũng chạy lệnh này.

### Bảng ánh xạ thư mục ↔ kiến trúc trong báo cáo (Chương 4–5)

| Thành phần trong báo cáo | Thư mục / tệp | Nội dung |
|---|---|---|
| **Tầng giao diện** – trang khách hàng | `src/pages/` | `HomePage` (khối tab Tìm chuyến bay / Tra cứu đơn / Hướng dẫn), `ResultsPage`, `PassengersPage`, `SeatPage`, `PaymentPage`, `DonePage`, `SupportPage`, `NotFoundPage` |
| Tầng giao diện – trang quản trị | `src/pages/admin/` | `AdminLoginPage`, `AdminLayout` (menu trái, chặn khi chưa đăng nhập), `BookingsPage`, `ServiceFeePage`, `AirlinesAirportsPage`, `StaffAccountsPage` |
| Thành phần giao diện dùng lại | `src/components/` | `FlightCard`, `FareCard`, `SeatMap`, `SeatLegend`, `PriceSummary`, `Stepper`, `StatusChip`, `Tabs`, `TicketTable`, `Countdown`, `DebugPanel`…; `home/` (khối Trang chủ, `HeroMedia` để trống chờ ảnh), `layout/` (header, footer), `admin/` (khung chi tiết đơn) |
| Trạng thái giao diện | `src/context/` | `BookingFlowContext` (đơn đang đặt, lưu `sessionStorage`), các hook đọc dữ liệu qua services |
| **Tầng dịch vụ** (use case) | `src/services/` | `searchService` (tìm chuyến, timeout từng hãng), `bookingService` (tạo đơn, giữ chỗ, tra cứu, yêu cầu hủy), `seatService` (sơ đồ ghế, kiểm tra quy tắc), `paymentService` (xác nhận giá, thanh toán), `ticketService` (xuất vé, đặt lại), `adminService` (đăng nhập, xử lý đơn, cấu hình), `debugService` (panel giả lập), `seedData` (8 đơn mẫu) |
| **Tầng nghiệp vụ** (domain) | `src/domain/` | `models` (hành khách, tiêu chí tìm kiếm, mã đơn), `bookingStatus` (máy trạng thái đơn, hàm `transition`), `seatRules` (QT01–QT03), `passportRules` (QT04), `priceCalculator` (QT05, QT08), `flightSchedule` (giờ hạ cánh theo giờ địa phương), `errors` (mã lỗi dùng chung) |
| **Cổng tích hợp** (gateway) – hãng bay | `src/gateways/AirlineGateway.js`, `src/gateways/airlines/` | Giao diện chung `search`, `getSeatMap`, `hold`, `reprice`, `issue`, `cancel` (trả Promise, trễ giả 300–1200 ms); 4 adapter `vietnamAirlines`, `vietjet`, `bamboo`, `vietravel` dùng chung `mockAirlineCore` |
| Cổng tích hợp – thanh toán, thông báo | `src/gateways/paymentGatewayMock.js`, `src/gateways/notificationMock.js` | Thanh toán giả lập (thẻ, QR, ví), email giả lập (ghi vào `localStorage`) |
| Giả lập lỗi | `src/gateways/simulation.js` | 5 công tắc lỗi mà adapter đọc |
| **Kho dữ liệu** | `src/store/bookingStore.js` | Đơn, phí dịch vụ, trạng thái hãng, tài khoản; lưu `localStorage`, đồng bộ giữa các tab |
| **Dữ liệu mẫu** | `src/data/` | `airlines.json`, `airports.json`, `routes.json` (thời gian bay, giá gốc), `flights.sample.json` (6 chuyến/ngày), `seatLayouts.json`, `staff.json`, `nationalities.json` |
| Cấu hình | `src/config.js` | Tên đại lý, tiền tố mã đơn, thời hạn giữ chỗ, timeout gọi hãng, thông tin hỗ trợ |
| Kiểm thử | `src/domain/__tests__/`, `src/services/__tests__/` | Unit test domain; test tích hợp TC01–TC14 ở tầng services |

**Mã lỗi dùng chung** (`domain/errors.js`): `VALIDATION_ERROR`, `SEAT_TAKEN`, `FARE_SOLD_OUT`, `PRICE_CHANGED`,
`HOLD_EXPIRED`, `SEAT_RULE_VIOLATION`, `PASSPORT_EXPIRING`, `AIRLINE_TIMEOUT`, `ISSUE_FAILED`.

**Nơi lưu dữ liệu trong trình duyệt:**

| Khóa | Nơi lưu | Nội dung |
|---|---|---|
| `fba:agency:v1` | `localStorage` | Đơn đặt vé, phí dịch vụ, trạng thái hãng, tài khoản nhân viên |
| `fba:airline:<mã hãng>` | `localStorage` | Kho chỗ của từng hãng giả lập (mã đặt chỗ, ghế đã giữ/bán) |
| `fba:outbox` | `localStorage` | Email giả lập đã gửi |
| `fba:debug-flags` | `localStorage` | Công tắc giả lập lỗi |
| `fba:flow` | `sessionStorage` | Đơn đang đặt dở của khách |
| `fba:admin-session` | `sessionStorage` | Phiên đăng nhập quản trị |

## 6. Quy tắc nghiệp vụ và trạng thái

| Mã | Quy tắc | Cài đặt ở |
|---|---|---|
| QT01 | Mỗi ghế trên một chặng chỉ thuộc một hành khách | `domain/seatRules.js` |
| QT02 | Ghế cạnh lối thoát hiểm (hàng 11–12) không bán cho trẻ em và em bé | `domain/seatRules.js` |
| QT03 | Em bé không có ghế riêng; số em bé ≤ số người lớn | `domain/seatRules.js`, `domain/models.js` |
| QT04 | Hộ chiếu còn hạn ít nhất 6 tháng tính từ ngày bay (khứ hồi tính từ ngày về) | `domain/passportRules.js` |
| QT05 | Giá ghế theo loại ghế; hạng Thương gia chọn ghế miễn phí | `domain/priceCalculator.js` |
| QT06 | Đơn Đang giữ chỗ quá 15 phút thì chuyển Hết hạn và trả ghế | `services/bookingService.js`, `domain/bookingStatus.js` |
| QT07 | Xác nhận lại giá với hãng trước khi thu tiền | `services/paymentService.js` |
| QT08 | Tổng tiền = giá vé + thuế phí + giá ghế + phí dịch vụ, cho mỗi khách, mỗi chặng | `domain/priceCalculator.js` |
| QT09 | Hủy vé phải qua nhân viên xác nhận | `services/bookingService.js`, `services/adminService.js` |

**Trạng thái đơn** – mọi lần đổi trạng thái đều đi qua `transition()` trong `domain/bookingStatus.js` và được ghi vào
lịch sử đơn (kèm tên nhân viên nếu do nhân viên thực hiện):

| Giá trị | Tên hiển thị | Chuyển tiếp hợp lệ |
|---|---|---|
| `DRAFT` | Nháp | → Đang giữ chỗ |
| `ON_HOLD` | Đang giữ chỗ | → Đã thanh toán, Hết hạn |
| `PAID` | Đã thanh toán | → Đã xuất vé, Cần xử lý |
| `NEEDS_ACTION` | Cần xử lý | → Đã xuất vé (nhân viên đặt lại), Đã hủy (hủy và hoàn tiền) |
| `TICKETED` | Đã xuất vé | → Yêu cầu hủy |
| `CANCEL_REQUESTED` | Yêu cầu hủy | → Đã hủy (xác nhận), Đã xuất vé (từ chối) |
| `EXPIRED` | Hết hạn | – |
| `CANCELLED` | Đã hủy | – |

**Số liệu kiểm tra nhanh:** VJ 938 HAN → NRT, Phổ thông tiết kiệm, 1 người lớn: giá vé **4.464.000 ₫**,
cất cánh 13:50, hạ cánh 21:20 giờ Tokyo.

## 7. Kiểm thử

```bash
npm test
```

- `src/domain/__tests__/`: unit test cho `seatRules`, `passportRules`, `priceCalculator`, `bookingStatus`, `flightSchedule`.
- `src/services/__tests__/bookingFlow.test.js`: test tích hợp tầng services với mock gateway, bám theo TC01–TC14,
  cộng các trường hợp tra cứu, khóa tài khoản, lịch sử thao tác của nhân viên.

**Chạy tay TC01–TC14 trên giao diện** (bật lỗi bằng panel ở [mục 4](#4-panel-giả-lập-lỗi)):

| TC | Cách làm | Kết quả mong đợi |
|---|---|---|
| TC01 | Tìm một chiều HAN → NRT | Có chuyến của 4 hãng; VJ 938 13:50 → 21:20, 4.464.000 ₫ |
| TC02 | Bật "Hãng VU không phản hồi", tìm lại | Hiện 3 hãng còn lại và thông báo Vietravel không phản hồi |
| TC03 | Khứ hồi, 2 người lớn, chọn 4 ghế, thanh toán | Tổng tiền đúng QT08; đơn Đã xuất vé |
| TC04 | Nhập hộ chiếu chỉ còn hạn 4 tháng | Không qua được bước Hành khách |
| TC05 | Trẻ em chọn ghế 11A | Bị từ chối (QT02) |
| TC06 | Hai hành khách chọn cùng một ghế | Bị từ chối (QT01) |
| TC07 | Bật "Giữ chỗ trả SEAT_TAKEN", giữ chỗ | Báo ghế vừa có người lấy, ghế thành Đã bán, phải chọn lại |
| TC08 | Chọn hạng Thương gia rồi chọn ghế | Giá ghế hiện "Miễn phí" |
| TC09 | Bật "Rút thời hạn giữ chỗ còn 30 giây", giữ chỗ rồi chờ | Đơn chuyển Hết hạn |
| TC10 | Bật "Reprice trả giá cao hơn", bấm Thanh toán | Hiện giá cũ/mới; chỉ thu tiền khi bấm đồng ý |
| TC11 | Bật "Xuất vé trả ISSUE_FAILED", thanh toán | Đơn Cần xử lý và hiện ở trang quản trị |
| TC12 | Đăng nhập nhân viên → đơn đó → "Đặt lại và xuất vé" | Đơn Đã xuất vé |
| TC13 | Tra cứu đơn → "Gửi yêu cầu hủy" → nhân viên "Xác nhận hủy" | Đơn Đã hủy |
| TC14 | Quản lý → Phí dịch vụ → đổi phí Vietjet Air → tìm lại | Kết quả dùng phí mới |

## 8. Các trang (routes)

| Đường dẫn | Trang |
|---|---|
| `/#/` | Trang chủ; `?tab=tim-chuyen` / `tra-cuu` / `huong-dan` chọn tab, `?tab=tra-cuu&ma=<mã đơn>` điền sẵn mã |
| `/#/ket-qua` | Kết quả tìm kiếm (tiêu chí nằm trên URL) |
| `/#/hanh-khach` | Thông tin hành khách và liên hệ |
| `/#/chon-ghe` | Chọn ghế |
| `/#/thanh-toan` | Thanh toán, đồng hồ giữ chỗ 15:00 |
| `/#/hoan-tat` | Hoàn tất, số vé điện tử |
| `/#/ho-tro` | Hỗ trợ |
| `/#/admin/login` | Đăng nhập nhân viên |
| `/#/admin/don-dat-ve` | Đơn đặt vé (`?loc=` trạng thái, `?q=` từ khóa, `?don=` mở chi tiết đơn) |
| `/#/admin/phi-dich-vu` | Phí dịch vụ (Quản lý) |
| `/#/admin/hang-va-san-bay` | Hãng và sân bay (Quản lý) |
| `/#/admin/tai-khoan` | Tài khoản nhân viên (Quản lý) |

## 9. Ngoài phạm vi bản này

Database, backend, thanh toán thật, gọi API thật của hãng, tài khoản khách hàng, đổi vé, mua thêm hành lý,
đa ngôn ngữ, và ảnh trên Trang chủ (component `HeroMedia` đã có sẵn, hiện để trống).

**Công nghệ:** React 19, React Router 7 (`HashRouter`), Vite, Vitest, JavaScript, CSS tự viết, font Be Vietnam Pro.
