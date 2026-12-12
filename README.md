# Chậmlại — Quản lý thời gian mạng xã hội

Ứng dụng web nhỏ giúp bạn theo dõi thời gian sử dụng mạng xã hội, quản lý danh sách việc cần làm và dành các khoảng thời gian ngắn để tập trung.

## Chạy ứng dụng

Mở `index.html` bằng trình duyệt hiện đại. Không cần cài đặt thư viện hay máy chủ.
Trang đầu tiên là slide chào mừng với tiêu đề “CHÀO MỪNG BẠN” và “QUẢN LÝ THỜI GIAN”; nút “Bắt đầu quản lý” sẽ mở giao diện chính.

## Tính năng

- Ghi và xóa thời gian sử dụng theo từng ứng dụng trong ngày.
- Thêm và xóa công việc kèm giờ bắt đầu và giờ kết thúc; danh sách chỉ hiển thị tên công việc và thời gian.
- Chọn trạng thái công việc: chưa thực hiện, đang thực hiện hoặc xong; hành động tương ứng được cập nhật theo trạng thái.
- Chia việc thành các khối có lối vào – lối ra và thời lượng dự kiến, khai báo phụ thuộc để xem sơ đồ khối, thứ tự làm kèm khung giờ cụ thể (chọn giờ bắt đầu, tự tính giờ xong), tổng thời gian cần và thời gian cho các khối cần tự học; bắt đầu phiên tập trung đúng số phút của từng khối; tải lưu đồ sản phẩm (.svg) về máy để lưu lại.
- Xem lưu đồ tổng quan ưu tiên luồng học tập: ghi việc, chia khối và ước lượng, xếp giờ bắt đầu–kết thúc dự kiến, tập trung, cập nhật tiến độ; việc chưa hoàn thành được nhắc lặp lại đến khi xong. Theo dõi thời gian mạng xã hội là chức năng hỗ trợ riêng. Có thể tải lưu đồ (.svg) về máy.
- Lưu đồ tổng quan sắp công việc theo giờ bắt đầu từ sớm đến muộn, đánh số thứ tự đầu tiên đến cuối cùng.
- Lưu đồ tổng quan có bước 4 để tổng hợp kết quả: số việc đã xong, số việc chưa xong và kết quả từng công việc.
- Chọn chu kỳ nhắc công việc chưa hoàn thành (15 phút, 30 phút, 1 giờ, 2 giờ hoặc 4 giờ); chỉ nhắc khi trang đang hiển thị và được sử dụng.
- Đồng hồ đếm ngược 25 phút để bắt đầu một phiên tập trung.
- Dữ liệu được lưu cục bộ trong trình duyệt bằng `localStorage`, không gửi lên máy chủ.

## Lưu ý

Thời gian sử dụng được ghi thủ công, ứng dụng không tự đọc thời gian màn hình từ thiết bị. Dữ liệu chỉ có trên trình duyệt và thiết bị đang sử dụng.
