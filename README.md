# Trello API

Backend quản lý công việc theo mô hình Kanban. Người dùng có thể tạo bảng, sắp xếp cột, di chuyển thẻ, bình luận và mời thành viên. Dự án cung cấp REST API bằng Express, lưu dữ liệu trong MongoDB và chuyển tiếp lời mời theo thời gian thực qua Socket.IO.

Kho mã nguồn này chỉ chứa backend. Bạn có thể kiểm tra API bằng terminal mà không cần chạy frontend.

## Chạy trên máy cá nhân

Cần Node.js từ 18 trở lên, Yarn Classic và MongoDB từ 5.0 trở lên. Dự án đã được kiểm tra trên Windows với Node.js 24.22.1, Yarn 1.22.22 và MongoDB 8.2.7.

Khởi động MongoDB rồi mở terminal tại thư mục chứa `package.json`. Nếu chưa có Yarn, chạy `npm install --global yarn@1.22.22` một lần.

```sh
yarn install --frozen-lockfile
yarn setup
yarn dev
```

Lệnh `yarn setup` tạo `.env` từ [tệp mẫu](.env.example) và sinh hai khóa JWT ngẫu nhiên. Nếu `.env` đã tồn tại, lệnh giữ nguyên nội dung. Khi thay đổi cấu hình, khởi động lại API để nạp giá trị mới.

Mở [GET /v1/status](http://localhost:8017/v1/status) hoặc kiểm tra bằng PowerShell trong terminal thứ hai.

```powershell
Invoke-RestMethod http://localhost:8017/v1/status
```

Khi kết nối MongoDB thành công, API trả về HTTP 200 cùng nội dung sau.

```json
{ "message": "APIs V1 are ready to use." }
```

## Cấu hình

| Biến trong `.env` | Cách sử dụng |
| --- | --- |
| `MONGODB_URI`, `DATABASE_NAME` | Mặc định kết nối `mongodb://127.0.0.1:27017` và dùng cơ sở dữ liệu `trello_local`. Có thể thay URI bằng chuỗi kết nối MongoDB Atlas. |
| `LOCAL_DEV_APP_HOST`, `LOCAL_DEV_APP_PORT` | Mặc định chạy tại `localhost:8017`. |
| `WEBSITE_DOMAIN_DEVELOPMENT`, `WEBSITE_DOMAIN_PRODUCTION` | Địa chỉ frontend cho CORS và liên kết xác minh. Môi trường phát triển dùng `http://localhost:5173`. Ghi đúng giao thức, tên miền và cổng, không thêm dấu `/` cuối. |
| `ACCESS_TOKEN_SECRET_SIGNATURE`, `REFRESH_TOKEN_SECRET_SIGNATURE` | Hai khóa ký JWT riêng. Dùng khóa khác nhau cho từng môi trường. |
| `ACCESS_TOKEN_LIFE`, `REFRESH_TOKEN_LIFE` | Thời hạn mặc định của access token là `1h` và refresh token là `14d`. |
| `BREVO_API_KEY`, `ADMIN_EMAIL_ADDRESS`, `ADMIN_EMAIL_NAME` | Khóa Brevo, email và tên người gửi dùng để gửi thư xác minh. |
| `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` | Cần khi tải ảnh đại diện hoặc ảnh bìa thẻ. API hỗ trợ JPEG và PNG, tối đa 10 MB mỗi ảnh. |
| `PORT` | Cổng HTTP ở chế độ production, mặc định là `8017`. |

Giữ thông tin đăng nhập và khóa dịch vụ trong `.env` hoặc biến môi trường của máy chủ. Chỉ đưa `.env.example` lên Git.

### Thử đăng ký khi chưa có Brevo

Khi chạy `yarn dev` với `BREVO_API_KEY` để trống, tài khoản mới vẫn phải được xác minh. Có thể thử toàn bộ quy trình trong PowerShell.

1. Tạo tài khoản bằng email thử và mật khẩu có ít nhất 8 ký tự, gồm chữ và số.

   ```powershell
   $api = 'http://localhost:8017/v1'
   $account = @{ email = 'demo@example.com'; password = 'Demo1234' }
   $body = $account | ConvertTo-Json
   Invoke-RestMethod "$api/users/register" -Method Post -ContentType 'application/json' -Body $body
   ```

2. Mở MongoDB Compass, vào `trello_local` → `users`, tìm bản ghi có email vừa đăng ký và sao chép giá trị `verifyToken`. Dán mã khi PowerShell yêu cầu.

   ```powershell
   $token = Read-Host 'Mã xác minh'
   $verify = @{ email = $account.email; token = $token } | ConvertTo-Json
   Invoke-RestMethod "$api/users/verify" -Method Put -ContentType 'application/json' -Body $verify
   ```

3. Đăng nhập, lưu cookie vào phiên PowerShell và lấy danh sách bảng.

   ```powershell
   Invoke-RestMethod "$api/users/login" -Method Post -ContentType 'application/json' -Body $body -SessionVariable session | Out-Null
   Invoke-RestMethod "$api/boards" -WebSession $session
   ```

Khi tích hợp frontend, bật `credentials: 'include'` với Fetch hoặc `withCredentials: true` với Axios để trình duyệt gửi cookie. Dùng cùng tên máy chủ cho frontend và API khi phát triển, ví dụ cùng dùng `localhost`.

## Các nhóm API

| Đường dẫn | Chức năng |
| --- | --- |
| `/v1/users` | Đăng ký, xác minh, đăng nhập, làm mới token, đăng xuất và cập nhật hồ sơ |
| `/v1/boards` | Tạo bảng, xem danh sách có phân trang, đọc chi tiết và cập nhật bảng |
| `PUT /v1/boards/supports/moving_card` | Di chuyển thẻ giữa hai cột |
| `/v1/columns` | Tạo, cập nhật và xóa cột cùng các thẻ trong cột |
| `/v1/cards` | Tạo và cập nhật thẻ, ảnh bìa, bình luận và thành viên |
| `/v1/invitations` | Gửi, xem, chấp nhận hoặc từ chối lời mời vào bảng |

Xem [định nghĩa các route](src/routes/v1) và [quy tắc kiểm tra dữ liệu](src/validations). Socket.IO dùng cùng cổng với API, nhận sự kiện `FE_USER_INVITED_TO_BOARD` và chuyển tiếp `BE_USER_INVITED_TO_BOARD` đến các client khác.

## Kiểm thử và chạy bản build

| Lệnh | Tác dụng |
| --- | --- |
| `yarn lint` | Kiểm tra mã nguồn, script thiết lập và bài kiểm thử bằng ESLint. |
| `yarn test` | Build và kiểm tra CORS, đăng nhập, xác minh, tạo bảng, cột và thẻ. |
| `yarn build` | Xóa bản build cũ và biên dịch bằng Babel vào `build/src`. |
| `yarn start` | Chạy bản đã biên dịch ở chế độ production. |
| `yarn production` | Build rồi chạy production trong một lệnh. |

`yarn test` cần MongoDB cục bộ ở `127.0.0.1:27017`, kể cả khi ứng dụng dùng Atlas. Bài kiểm thử dùng cổng riêng, tạo cơ sở dữ liệu tạm với tiền tố `trello_test_` và xóa sau khi chạy. Không có email thật nào được gửi.

Khi triển khai, cấu hình MongoDB, khóa JWT riêng, `WEBSITE_DOMAIN_PRODUCTION` và HTTPS để trình duyệt gửi cookie bảo mật. Cấu hình Brevo trước khi mở đăng ký. Nếu thiếu cấu hình email, API đăng ký trả về HTTP 503. Tính năng tải ảnh cũng trả về HTTP 503 nếu chưa cấu hình Cloudinary.

Nếu gặp `EADDRINUSE`, kiểm tra xem API đã chạy ở cổng đó chưa hoặc thay đổi cổng trong `.env`. Nếu gặp `ECONNREFUSED` khi kết nối MongoDB, kiểm tra dịch vụ MongoDB và địa chỉ trong `MONGODB_URI`.
