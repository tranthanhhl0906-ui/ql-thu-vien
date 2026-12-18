import { UserRole } from '../repositories/interfaces.js';

export type Permission =
  | 'BOOK_READ'
  | 'BOOK_CREATE'
  | 'BOOK_UPDATE'
  | 'BOOK_DELETE'
  | 'BOOK_COPY_MANAGE'
  | 'CATEGORY_CREATE'
  | 'LOAN_VIEW_OWN'
  | 'LOAN_VIEW_ALL'
  | 'LOAN_ISSUE'
  | 'LOAN_RETURN'
  | 'LOAN_RENEW_OWN'
  | 'LOAN_RENEW_ANY'
  | 'LOAN_REQUEST_ONLINE'
  | 'RESERVATION_CREATE'
  | 'RESERVATION_VIEW_OWN'
  | 'RESERVATION_VIEW_ALL'
  | 'RESERVATION_CANCEL_ANY'
  | 'FINE_VIEW_OWN'
  | 'FINE_VIEW_ALL'
  | 'FINE_COLLECT'
  | 'FINE_WAIVE'
  | 'DASHBOARD_VIEW'
  | 'REPORT_EXPORT'
  | 'USER_VIEW_LIST'
  | 'READER_CARD_MANAGE'
  | 'USER_CREATE'
  | 'USER_UPDATE'
  | 'USER_CHANGE_ROLE'
  | 'USER_LOCK_UNLOCK'
  | 'USER_RESET_PASSWORD'
  | 'SYSTEM_SETTINGS_MANAGE'
  | 'SYSTEM_BACKUP';

export interface PermissionCatalogItem {
  code: Permission;
  group: string;
  label: string;
  description: string;
}

const READER_PERMISSIONS: readonly Permission[] = [
  'BOOK_READ',
  'LOAN_VIEW_OWN',
  'LOAN_RENEW_OWN',
  'LOAN_REQUEST_ONLINE',
  'RESERVATION_CREATE',
  'RESERVATION_VIEW_OWN',
  'FINE_VIEW_OWN',
];

const LIBRARIAN_PERMISSIONS: readonly Permission[] = [
  ...READER_PERMISSIONS,
  'BOOK_CREATE',
  'BOOK_UPDATE',
  'BOOK_COPY_MANAGE',
  'CATEGORY_CREATE',
  'LOAN_VIEW_ALL',
  'LOAN_ISSUE',
  'LOAN_RETURN',
  'LOAN_RENEW_ANY',
  'RESERVATION_VIEW_ALL',
  'RESERVATION_CANCEL_ANY',
  'FINE_VIEW_ALL',
  'FINE_COLLECT',
  'FINE_WAIVE',
  'DASHBOARD_VIEW',
  'REPORT_EXPORT',
  'USER_VIEW_LIST',
  'READER_CARD_MANAGE',
];

const ADMIN_PERMISSIONS: readonly Permission[] = [
  ...LIBRARIAN_PERMISSIONS,
  'BOOK_DELETE',
  'USER_CREATE',
  'USER_UPDATE',
  'USER_CHANGE_ROLE',
  'USER_LOCK_UNLOCK',
  'USER_RESET_PASSWORD',
  'SYSTEM_SETTINGS_MANAGE',
  'SYSTEM_BACKUP',
];

export const ROLE_PERMISSIONS: Record<UserRole, readonly Permission[]> = {
  READER: READER_PERMISSIONS,
  LIBRARIAN: LIBRARIAN_PERMISSIONS,
  ADMIN: ADMIN_PERMISSIONS,
};

export const PERMISSION_CATALOG: readonly PermissionCatalogItem[] = [
  {
    code: 'BOOK_READ',
    group: 'Danh mục & Kho sách',
    label: 'Tra cứu đầu sách & bản sao',
    description: 'Tìm kiếm theo tên, tác giả, ISBN, thể loại và xem tình trạng bản sao vật lý.',
  },
  {
    code: 'BOOK_CREATE',
    group: 'Danh mục & Kho sách',
    label: 'Thêm đầu sách mới',
    description: 'Tạo đầu sách kèm số lượng bản sao khởi tạo trong thư viện.',
  },
  {
    code: 'BOOK_UPDATE',
    group: 'Danh mục & Kho sách',
    label: 'Chỉnh sửa thông tin đầu sách',
    description: 'Cập nhật nhan đề, tác giả, NXB, năm xuất bản, vị trí kệ, mô tả.',
  },
  {
    code: 'BOOK_COPY_MANAGE',
    group: 'Danh mục & Kho sách',
    label: 'Quản lý bản sao vật lý',
    description: 'Bổ sung mã vạch TLU-BK-NNN, cập nhật tình trạng vật lý hoặc báo mất bản sao.',
  },
  {
    code: 'CATEGORY_CREATE',
    group: 'Danh mục & Kho sách',
    label: 'Thêm thể loại sách mới',
    description: 'Mở rộng danh mục phân loại sách trong thư viện.',
  },
  {
    code: 'BOOK_DELETE',
    group: 'Danh mục & Kho sách',
    label: 'Xóa đầu sách khỏi kho',
    description: 'Chỉ Quản trị viên được xóa đầu sách chưa phát sinh lịch sử mượn/đặt trước.',
  },
  {
    code: 'LOAN_VIEW_OWN',
    group: 'Lưu thông Mượn – Trả',
    label: 'Xem phiếu mượn cá nhân',
    description: 'Theo dõi lịch sử và hạn trả các cuốn sách đang mượn của bản thân.',
  },
  {
    code: 'LOAN_VIEW_ALL',
    group: 'Lưu thông Mượn – Trả',
    label: 'Xem toàn bộ phiếu mượn',
    description: 'Giám sát tất cả phiếu mượn và danh sách phiếu quá hạn toàn thư viện.',
  },
  {
    code: 'LOAN_ISSUE',
    group: 'Lưu thông Mượn – Trả',
    label: 'Lập phiếu mượn tại quầy',
    description: 'Kiểm tra điều kiện mượn và cấp phiếu tuần tự PM-YYYY-NNNN (14 ngày).',
  },
  {
    code: 'LOAN_RETURN',
    group: 'Lưu thông Mượn – Trả',
    label: 'Xử lý trả sách & ghi nhận mất',
    description: 'Xem trước tiền phạt, cập nhật tình trạng sách và điều phối hàng đợi đặt trước.',
  },
  {
    code: 'LOAN_RENEW_OWN',
    group: 'Lưu thông Mượn – Trả',
    label: 'Tự gia hạn phiếu cá nhân',
    description: 'Gia hạn trực tuyến +7 ngày (tối đa 2 lần) khi chưa quá hạn và không có đặt trước.',
  },
  {
    code: 'LOAN_RENEW_ANY',
    group: 'Lưu thông Mượn – Trả',
    label: 'Gia hạn hộ phiếu bạn đọc',
    description: 'Hỗ trợ gia hạn cho bất kỳ bạn đọc nào tại quầy thủ thư.',
  },
  {
    code: 'LOAN_REQUEST_ONLINE',
    group: 'Lưu thông Mượn – Trả',
    label: 'Gửi yêu cầu mượn sách online',
    description: 'Độc giả gửi yêu cầu mượn sách khả dụng trực tuyến để thủ thư duyệt cấp phiếu.',
  },
  {
    code: 'RESERVATION_CREATE',
    group: 'Đặt trước & Hàng đợi',
    label: 'Đặt trước khi hết sách',
    description: 'Tham gia hàng đợi đặt trước FIFO (chờ 30 ngày, giữ chỗ 3 ngày).',
  },
  {
    code: 'RESERVATION_VIEW_OWN',
    group: 'Đặt trước & Hàng đợi',
    label: 'Xem phiếu đặt trước cá nhân',
    description: 'Theo dõi vị trí và trạng thái phiếu đặt trước của bản thân.',
  },
  {
    code: 'RESERVATION_VIEW_ALL',
    group: 'Đặt trước & Hàng đợi',
    label: 'Xem toàn bộ hàng đợi đặt trước',
    description: 'Quản lý danh sách chờ và phiếu giữ chỗ READY trên toàn hệ thống.',
  },
  {
    code: 'RESERVATION_CANCEL_ANY',
    group: 'Đặt trước & Hàng đợi',
    label: 'Hủy & điều phối phiếu giữ chỗ',
    description: 'Hủy phiếu đặt trước của bạn đọc và tự động chuyển bản sao cho người kế tiếp.',
  },
  {
    code: 'FINE_VIEW_OWN',
    group: 'Phí phạt & Báo cáo',
    label: 'Xem phí phạt cá nhân',
    description: 'Kiểm tra chi tiết các khoản phạt trễ hạn hoặc mất sách của bản thân.',
  },
  {
    code: 'FINE_VIEW_ALL',
    group: 'Phí phạt & Báo cáo',
    label: 'Xem toàn bộ phí phạt',
    description: 'Theo dõi công nợ chưa thu, đã thu và đã miễn giảm của toàn bộ bạn đọc.',
  },
  {
    code: 'FINE_COLLECT',
    group: 'Phí phạt & Báo cáo',
    label: 'Thu phí phạt tại quầy',
    description: 'Xác nhận bạn đọc đã thanh toán khoản phạt và ghi nhận doanh thu.',
  },
  {
    code: 'FINE_WAIVE',
    group: 'Phí phạt & Báo cáo',
    label: 'Miễn giảm phí phạt',
    description: 'Xử lý miễn giảm phí phạt trong các trường hợp đặc biệt có xác nhận.',
  },
  {
    code: 'DASHBOARD_VIEW',
    group: 'Phí phạt & Báo cáo',
    label: 'Xem Dashboard thống kê & Audit Log',
    description: 'Truy cập báo cáo KPI, biểu đồ thể loại, cảnh báo quá hạn và nhật ký thao tác.',
  },
  {
    code: 'REPORT_EXPORT',
    group: 'Phí phạt & Báo cáo',
    label: 'Xuất báo cáo thống kê CSV',
    description: 'Xuất file báo cáo KPI, tồn kho theo thể loại và danh sách quá hạn dạng CSV.',
  },
  {
    code: 'USER_VIEW_LIST',
    group: 'Quản trị Người dùng & Phân quyền',
    label: 'Tra cứu danh sách bạn đọc & nhân sự',
    description: 'Xem danh sách thẻ bạn đọc và nhân sự trên hệ thống.',
  },
  {
    code: 'READER_CARD_MANAGE',
    group: 'Quản trị Người dùng & Phân quyền',
    label: 'Gia hạn thẻ độc giả định kỳ',
    description: 'Thủ thư và Quản trị viên gia hạn thời hạn sử dụng thẻ bạn đọc (+1 năm).',
  },
  {
    code: 'USER_CREATE',
    group: 'Quản trị Người dùng & Phân quyền',
    label: 'Tạo tài khoản mới',
    description: 'Độc quyền Quản trị viên: cấp mới Bạn đọc, Thủ thư hoặc Quản trị viên.',
  },
  {
    code: 'USER_UPDATE',
    group: 'Quản trị Người dùng & Phân quyền',
    label: 'Cập nhật hồ sơ tài khoản',
    description: 'Độc quyền Quản trị viên: chỉnh sửa họ tên và số điện thoại tài khoản.',
  },
  {
    code: 'USER_CHANGE_ROLE',
    group: 'Quản trị Người dùng & Phân quyền',
    label: 'Phân quyền / đổi vai trò',
    description: 'Độc quyền Quản trị viên: nâng hoặc hạ vai trò giữa Bạn đọc, Thủ thư và Admin.',
  },
  {
    code: 'USER_LOCK_UNLOCK',
    group: 'Quản trị Người dùng & Phân quyền',
    label: 'Khóa / mở khóa tài khoản',
    description: 'Độc quyền Quản trị viên: vô hiệu hóa hoặc khôi phục quyền đăng nhập tức thời.',
  },
  {
    code: 'USER_RESET_PASSWORD',
    group: 'Quản trị Người dùng & Phân quyền',
    label: 'Đặt lại mật khẩu tài khoản',
    description: 'Độc quyền Quản trị viên: cấp lại mật khẩu mới cho bất kỳ tài khoản nào.',
  },
  {
    code: 'SYSTEM_SETTINGS_MANAGE',
    group: 'Hệ thống & Cấu hình',
    label: 'Thiết lập quy định mượn trả & mức phạt',
    description: 'Độc quyền Quản trị viên: điều chỉnh số ngày mượn, giới hạn cuốn và đơn giá phạt.',
  },
  {
    code: 'SYSTEM_BACKUP',
    group: 'Hệ thống & Cấu hình',
    label: 'Sao lưu toàn bộ dữ liệu hệ thống',
    description: 'Độc quyền Quản trị viên: xuất bản sao lưu JSON toàn bộ dữ liệu thư viện an toàn.',
  },
];

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role].includes(permission);
}

export function getPermissionsForRole(role: UserRole): Permission[] {
  return [...ROLE_PERMISSIONS[role]];
}

export function getRolePermissionMatrix(): Record<UserRole, Permission[]> {
  return {
    READER: [...ROLE_PERMISSIONS.READER],
    LIBRARIAN: [...ROLE_PERMISSIONS.LIBRARIAN],
    ADMIN: [...ROLE_PERMISSIONS.ADMIN],
  };
}
