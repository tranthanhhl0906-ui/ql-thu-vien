import bcrypt from 'bcryptjs';
import { DatabaseSync } from 'node:sqlite';
import { getTodayIso } from '../../domain/dateUtils.js';
import { calculateLateFine } from '../../domain/fineCalculator.js';
import { addDaysIso } from '../../domain/loanPolicy.js';

function findDueDateExactlyDaysLate(today: string, targetDaysLate: number): string {
  for (let offset = targetDaysLate; offset <= targetDaysLate + 7; offset++) {
    const candidate = addDaysIso(today, -offset);
    if (calculateLateFine(candidate, today).daysLate === targetDaysLate) {
      return candidate;
    }
  }
  for (let offset = targetDaysLate; offset <= targetDaysLate + 7; offset++) {
    const candidate = addDaysIso(today, -offset);
    if (calculateLateFine(candidate, today).daysLate >= targetDaysLate) {
      return candidate;
    }
  }
  return addDaysIso(today, -targetDaysLate);
}

let cachedSeedHashes: { adminHash: string; libHash: string; readerHash: string } | null = null;

function getSeedHashes() {
  if (!cachedSeedHashes) {
    cachedSeedHashes = {
      adminHash: bcrypt.hashSync('Admin@123', 10),
      libHash: bcrypt.hashSync('ThuThu@123', 10),
      readerHash: bcrypt.hashSync('SinhVien@123', 10),
    };
  }
  return cachedSeedHashes;
}

const LAST_NAMES = [
  'Nguyễn', 'Trần', 'Lê', 'Phạm', 'Hoàng', 'Huỳnh', 'Phan', 'Vũ', 'Võ', 'Đặng',
  'Bùi', 'Đỗ', 'Hồ', 'Ngô', 'Dương', 'Lý', 'Trịnh', 'Đinh', 'Mai', 'Tạ',
];
const MIDDLE_NAMES = [
  'Văn', 'Thị', 'Minh', 'Hoàng', 'Ngọc', 'Quốc', 'Thanh', 'Đức', 'Anh', 'Khánh',
  'Gia', 'Phương', 'Tuấn', 'Quang', 'Nhật', 'Bảo', 'Thu', 'Hải',
];
const FIRST_NAMES = [
  'An', 'Anh', 'Bảo', 'Bình', 'Châu', 'Cường', 'Dũng', 'Dương', 'Đạt', 'Giang',
  'Hà', 'Hải', 'Hân', 'Hiếu', 'Hoa', 'Hùng', 'Huy', 'Huyền', 'Khánh', 'Khoa',
  'Kiên', 'Kiệt', 'Lan', 'Linh', 'Long', 'Mai', 'Minh', 'My', 'Nam', 'Ngân',
  'Ngọc', 'Nhân', 'Nhi', 'Nhung', 'Phong', 'Phúc', 'Phương', 'Quân', 'Quang', 'Quyên',
  'Sơn', 'Tâm', 'Thảo', 'Thắng', 'Thành', 'Thịnh', 'Thu', 'Thúy', 'Thư', 'Tiến',
  'Toàn', 'Trang', 'Trí', 'Trinh', 'Trung', 'Trúc', 'Tú', 'Tuấn', 'Tùng', 'Uyên',
  'Vân', 'Việt', 'Vinh', 'Vũ', 'Vy', 'Xuân', 'Yến',
];

function buildDeterministicFullName(index: number): string {
  const last = LAST_NAMES[(index * 7) % LAST_NAMES.length];
  const mid = MIDDLE_NAMES[(index * 5 + 3) % MIDDLE_NAMES.length];
  const first = FIRST_NAMES[(index * 11 + 2) % FIRST_NAMES.length];
  return `${last} ${mid} ${first}`;
}

export function seedDatabase(db: DatabaseSync, forceReset = false): { seeded: boolean } {
  db.exec('BEGIN IMMEDIATE');
  try {
    if (forceReset) {
      db.exec(`
        DELETE FROM system_settings;
        DELETE FROM audit_logs;
        DELETE FROM fines;
        DELETE FROM reservations;
        DELETE FROM loans;
        DELETE FROM book_copies;
        DELETE FROM books;
        DELETE FROM categories;
        DELETE FROM users;
      `);
    }

    const countRow = db.prepare('SELECT COUNT(*) AS cnt FROM users').get() as { cnt: number };
    if (Number(countRow.cnt) > 0) {
      db.exec('COMMIT');
      return { seeded: false };
    }

    const today = getTodayIso();
    const overdue5Date = findDueDateExactlyDaysLate(today, 5);
    const overdue3Date = findDueDateExactlyDaysLate(today, 3);
    const overdue9Date = findDueDateExactlyDaysLate(today, 9);

    // Tái sử dụng 3 hash bcrypt đã cache để nạp 320 tài khoản chỉ mất vài ms
    const { adminHash, libHash, readerHash } = getSeedHashes();

    const defaultCardExpiry = addDaysIso(today, 365);

    const insertUserStmt = db.prepare(
      `INSERT INTO users (username, member_code, full_name, email, password_hash, role, phone, status, card_expires_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const insertUser = {
      run: (
        username: string,
        memberCode: string,
        fullName: string,
        email: string,
        passwordHash: string,
        role: string,
        phone: string,
        status: string
      ) => insertUserStmt.run(username, memberCode, fullName, email, passwordHash, role, phone, status, defaultCardExpiry),
    };

    // 2 Quản trị viên
    const adminId = Number(
      insertUser.run('admin', 'AD001', 'Trần Xuân Thành', 'admin@thanglong.edu.vn', adminHash, 'ADMIN', '0901000001', 'ACTIVE')
        .lastInsertRowid
    );
    const admin2Id = Number(
      insertUser.run('admin02', 'AD002', 'Phạm Văn Phát', 'admin02@thanglong.edu.vn', adminHash, 'ADMIN', '0901000003', 'ACTIVE')
        .lastInsertRowid
    );

    // 3 Thủ thư
    const libId = Number(
      insertUser.run('thuthu', 'TT001', 'Trần Xuân Thành', 'thuthu@thanglong.edu.vn', libHash, 'LIBRARIAN', '0901000002', 'ACTIVE')
        .lastInsertRowid
    );
    const lib2Id = Number(
      insertUser.run('thuthu02', 'TT002', 'Phạm Văn Phát', 'thuthu02@thanglong.edu.vn', libHash, 'LIBRARIAN', '0901000004', 'ACTIVE')
        .lastInsertRowid
    );
    const lib3Id = Number(
      insertUser.run('thuthu03', 'TT003', 'Vũ Ngọc Mai', 'thuthu03@thanglong.edu.vn', libHash, 'LIBRARIAN', '0901000005', 'ACTIVE')
        .lastInsertRowid
    );

    // 15 Bạn đọc (A45101..A45115, trong đó sv15 bị khóa để demo & test RBAC/LOCKED)
    const sv01Id = Number(
      insertUser.run('sv01', 'A45101', 'Lê Văn Hùng', 'sv01@thanglong.edu.vn', readerHash, 'READER', '0912345601', 'ACTIVE')
        .lastInsertRowid
    );
    const sv02Id = Number(
      insertUser.run('sv02', 'A45102', 'Phạm Thu Thảo', 'sv02@thanglong.edu.vn', readerHash, 'READER', '0912345602', 'ACTIVE')
        .lastInsertRowid
    );
    const sv03Id = Number(
      insertUser.run('sv03', 'A45103', 'Trần Quốc Bảo', 'sv03@thanglong.edu.vn', readerHash, 'READER', '0912345603', 'ACTIVE')
        .lastInsertRowid
    );
    const sv04Id = Number(
      insertUser.run('sv04', 'A45104', 'Nguyễn Khánh Linh', 'sv04@thanglong.edu.vn', readerHash, 'READER', '0912345604', 'ACTIVE')
        .lastInsertRowid
    );
    const sv05Id = Number(
      insertUser.run('sv05', 'A45105', 'Vũ Đình Khoa', 'sv05@thanglong.edu.vn', readerHash, 'READER', '0912345605', 'ACTIVE')
        .lastInsertRowid
    );
    const sv06Id = Number(
      insertUser.run('sv06', 'A45106', 'Đặng Minh Châu', 'sv06@thanglong.edu.vn', readerHash, 'READER', '0912345606', 'ACTIVE')
        .lastInsertRowid
    );
    Number(
      insertUser.run('sv07', 'A45107', 'Ngô Tuấn Kiệt', 'sv07@thanglong.edu.vn', readerHash, 'READER', '0912345607', 'ACTIVE')
        .lastInsertRowid
    );
    const sv08Id = Number(
      insertUser.run('sv08', 'A45108', 'Bùi Gia Huy', 'sv08@thanglong.edu.vn', readerHash, 'READER', '0912345608', 'ACTIVE')
        .lastInsertRowid
    );
    const sv09Id = Number(
      insertUser.run('sv09', 'A45109', 'Lý Phương Anh', 'sv09@thanglong.edu.vn', readerHash, 'READER', '0912345609', 'ACTIVE')
        .lastInsertRowid
    );
    Number(
      insertUser.run('sv10', 'A45110', 'Dương Hoàng Nam', 'sv10@thanglong.edu.vn', readerHash, 'READER', '0912345610', 'ACTIVE')
        .lastInsertRowid
    );
    const sv11Id = Number(
      insertUser.run('sv11', 'A45111', 'Trịnh Hải Yến', 'sv11@thanglong.edu.vn', readerHash, 'READER', '0912345611', 'ACTIVE')
        .lastInsertRowid
    );
    const sv12Id = Number(
      insertUser.run('sv12', 'A45112', 'Mai Quang Vinh', 'sv12@thanglong.edu.vn', readerHash, 'READER', '0912345612', 'ACTIVE')
        .lastInsertRowid
    );
    const sv13Id = Number(
      insertUser.run('sv13', 'A45113', 'Hồ Thanh Trúc', 'sv13@thanglong.edu.vn', readerHash, 'READER', '0912345613', 'ACTIVE')
        .lastInsertRowid
    );
    const sv14Id = Number(
      insertUser.run('sv14', 'A45114', 'Phan Nhật Minh', 'sv14@thanglong.edu.vn', readerHash, 'READER', '0912345614', 'ACTIVE')
        .lastInsertRowid
    );
    const sv15Id = Number(
      insertUser.run('sv15', 'A45115', 'Tạ Đức Anh', 'sv15@thanglong.edu.vn', readerHash, 'READER', '0912345615', 'LOCKED')
        .lastInsertRowid
    );

    // Bổ sung +300 người dùng hệ thống (id = 21..320, tổng 320 tài khoản: 5 Admin, 15 Thủ thư, 300 Bạn đọc)
    // +3 Quản trị viên (AD003..AD005)
    const extraAdmins = [
      ['admin03', 'AD003', 'Phạm Hoàng Nam', 'admin03@thanglong.edu.vn', '0901000006'],
      ['admin04', 'AD004', 'Lê Thị Minh Ngọc', 'admin04@thanglong.edu.vn', '0901000007'],
      ['admin05', 'AD005', 'Trần Quang Khải', 'admin05@thanglong.edu.vn', '0901000008'],
    ] as const;
    for (const [username, memberCode, fullName, email, phone] of extraAdmins) {
      insertUser.run(username, memberCode, fullName, email, adminHash, 'ADMIN', phone, 'ACTIVE');
    }

    // +12 Thủ thư / Quản lý (TT004..TT015)
    for (let n = 4; n <= 15; n++) {
      const num2 = String(n).padStart(2, '0');
      const num3 = String(n).padStart(3, '0');
      insertUser.run(
        `thuthu${num2}`,
        `TT${num3}`,
        buildDeterministicFullName(500 + n),
        `thuthu${num2}@thanglong.edu.vn`,
        libHash,
        'LIBRARIAN',
        `09020000${num2}`,
        'ACTIVE'
      );
    }

    // +285 Bạn đọc (sv016..sv300, mã thẻ A45116..A45400, giữ nguyên tiền tố BD- cho tự đăng ký)
    for (let n = 16; n <= 300; n++) {
      const num3 = String(n).padStart(3, '0');
      const username = `sv${num3}`;
      const memberCode = `A${45100 + n}`;
      const phone = `098${String(1000000 + n * 37).slice(-7)}`;
      const status = n % 25 === 0 ? 'LOCKED' : 'ACTIVE';
      insertUser.run(
        username,
        memberCode,
        buildDeterministicFullName(n),
        `${username}@thanglong.edu.vn`,
        readerHash,
        'READER',
        phone,
        status
      );
    }

    const insertCat = db.prepare(
      'INSERT INTO categories (code, name, description) VALUES (?, ?, ?)'
    );
    const catIds = {
      cnpm: Number(insertCat.run('CNPM', 'Công nghệ phần mềm', 'Quy trình, thiết kế, kiểm thử và bảo trì phần mềm').lastInsertRowid),
      csdl: Number(insertCat.run('CSDL', 'Cơ sở dữ liệu', 'Thiết kế ERD, SQL và hệ quản trị dữ liệu').lastInsertRowid),
      ctdl: Number(insertCat.run('CTDL', 'Thuật toán & Cấu trúc dữ liệu', 'Giải thuật, tối ưu và lập trình cơ bản').lastInsertRowid),
      web: Number(insertCat.run('WEB', 'Phát triển Web', 'Frontend, Backend, REST API và kiến trúc Web').lastInsertRowid),
      ai: Number(insertCat.run('AI', 'Trí tuệ nhân tạo', 'Học máy, LLM và ứng dụng AI').lastInsertRowid),
      kynang: Number(insertCat.run('KNM', 'Tâm lý & Kỹ năng sống', 'Phát triển bản thân, tư duy, tâm lý học và quản trị dự án').lastInsertRowid),
      ktql: Number(insertCat.run('KTQL', 'Kinh tế & Quản lý', 'Kinh tế học vi mô/vĩ mô, tài chính, khởi nghiệp và quản trị').lastInsertRowid),
      vhvn: Number(insertCat.run('VHVN', 'Văn học Việt Nam', 'Tác phẩm văn học kinh điển và hiện đại Việt Nam').lastInsertRowid),
      vhtg: Number(insertCat.run('VHTG', 'Văn học Thế giới', 'Tiểu thuyết kinh điển và sách bán chạy quốc tế').lastInsertRowid),
      lsdt: Number(insertCat.run('LSDT', 'Lịch sử & Triết học', 'Lịch sử Việt Nam, lịch sử nhân loại và tư tưởng triết học').lastInsertRowid),
    };

    const insertBook = db.prepare(
      `INSERT INTO books (isbn, title, author, publisher, publish_year, category_id, shelf_location, description, cover_color, cover_url, cover_price)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );

    // 30 đầu sách / tổng 90 bản sao (12 sách CNTT nền tảng + 18 sách tuyển chọn từ metaisach.com/ebooks)
    // Lưu ý: giữ nguyên 12 đầu sách đầu tiên (Design Patterns & Clean Architecture 1 bản) để khớp kịch bản Demo & Test.
    const booksData = [
      {
        isbn: '978-0133943030',
        title: 'Software Engineering (10th Edition)',
        author: 'Ian Sommerville',
        publisher: 'Pearson',
        year: 2015,
        cat: catIds.cnpm,
        shelf: 'Kệ A1-01',
        desc: 'Giáo trình kinh điển về kỹ nghệ yêu cầu, mô hình hóa, kiến trúc, kiểm thử và tiến hóa phần mềm.',
        color: '#1E3A5F',
        copies: 4,
      },
      {
        isbn: '978-1108497114',
        title: 'Software Engineering: Basic Principles and Best Practices',
        author: 'Ravi Sethi',
        publisher: 'Cambridge University Press',
        year: 2022,
        cat: catIds.cnpm,
        shelf: 'Kệ A1-02',
        desc: 'Giáo trình chính học phần CSE1531: tiến trình, module hóa Parnas, TDD và đạo đức kỹ sư.',
        color: '#0F1D32',
        copies: 3,
      },
      {
        isbn: '978-0132350884',
        title: 'Clean Code: A Handbook of Agile Software Craftsmanship',
        author: 'Robert C. Martin',
        publisher: 'Prentice Hall',
        year: 2008,
        cat: catIds.cnpm,
        shelf: 'Kệ A1-03',
        desc: 'Nguyên tắc viết mã sạch, đặt tên, tách hàm, refactoring và kiểm thử đơn vị.',
        color: '#9A3412',
        copies: 3,
      },
      {
        isbn: '978-0201633610',
        title: 'Design Patterns: Elements of Reusable Object-Oriented Software',
        author: 'Erich Gamma, Richard Helm, Ralph Johnson, John Vlissides',
        publisher: 'Addison-Wesley',
        year: 1994,
        cat: catIds.cnpm,
        shelf: 'Kệ A1-04',
        desc: '23 mẫu thiết kế hướng đối tượng kinh điển (GoF) phục vụ tái sử dụng phần mềm.',
        color: '#3F4E4F',
        copies: 1,
      },
      {
        isbn: '978-0134494166',
        title: 'Clean Architecture',
        author: 'Robert C. Martin',
        publisher: 'Prentice Hall',
        year: 2017,
        cat: catIds.cnpm,
        shelf: 'Kệ A1-05',
        desc: 'Kiến trúc phân tầng, tách biệt nghiệp vụ khỏi cơ sở dữ liệu và giao diện.',
        color: '#7C2D12',
        copies: 1,
      },
      {
        isbn: '978-0321125217',
        title: 'Domain-Driven Design',
        author: 'Eric Evans',
        publisher: 'Addison-Wesley',
        year: 2003,
        cat: catIds.cnpm,
        shelf: 'Kệ A2-01',
        desc: 'Phân tích mô hình miền nghiệp vụ và ngôn ngữ chung giữa kỹ sư và chuyên gia.',
        color: '#2C3E50',
        copies: 3,
      },
      {
        isbn: '978-0133970777',
        title: 'Fundamentals of Database Systems',
        author: 'Ramez Elmasri, Shamkant B. Navathe',
        publisher: 'Pearson',
        year: 2016,
        cat: catIds.csdl,
        shelf: 'Kệ B1-01',
        desc: 'Mô hình thực thể liên kết ERD, đại số quan hệ, chuẩn hóa 1NF-3NF-BCNF và giao dịch.',
        color: '#1B4332',
        copies: 4,
      },
      {
        isbn: '978-1449373320',
        title: 'Designing Data-Intensive Applications',
        author: 'Martin Kleppmann',
        publisher: "O'Reilly Media",
        year: 2017,
        cat: catIds.csdl,
        shelf: 'Kệ B1-02',
        desc: 'Nguyên lý lưu trữ, chỉ mục, sao chép dữ liệu và độ tin cậy của hệ thống lớn.',
        color: '#7F1D1D',
        copies: 4,
      },
      {
        isbn: '978-0262046305',
        title: 'Introduction to Algorithms (CLRS)',
        author: 'Thomas H. Cormen, Charles E. Leiserson',
        publisher: 'MIT Press',
        year: 2022,
        cat: catIds.ctdl,
        shelf: 'Kệ C1-01',
        desc: 'Tài liệu nền tảng về cấu trúc dữ liệu, quy hoạch động, đồ thị và độ phức tạp.',
        color: '#312E81',
        copies: 4,
      },
      {
        isbn: '978-1098156152',
        title: 'Learning TypeScript & React Web Systems',
        author: 'Josh Goldberg',
        publisher: "O'Reilly Media",
        year: 2023,
        cat: catIds.web,
        shelf: 'Kệ D1-01',
        desc: 'Phát triển ứng dụng Web an toàn kiểu dữ liệu với TypeScript và React hiện đại.',
        color: '#0F4C5C',
        copies: 3,
      },
      {
        isbn: '978-1805121234',
        title: 'Programming with GitHub Copilot',
        author: 'Kurt Dowswell',
        publisher: 'Packt Publishing',
        year: 2024,
        cat: catIds.ai,
        shelf: 'Kệ E1-01',
        desc: 'Ứng dụng công cụ AI hỗ trợ sinh test, thiết kế prompt và review mã nguồn có trách nhiệm.',
        color: '#4A1D96',
        copies: 3,
      },
      {
        isbn: '978-0201616224',
        title: 'The Pragmatic Programmer',
        author: 'David Thomas, Andrew Hunt',
        publisher: 'Addison-Wesley',
        year: 2019,
        cat: catIds.kynang,
        shelf: 'Kệ F1-01',
        desc: 'Tư duy kỹ sư phần mềm chuyên nghiệp, tự động hóa kiểm thử và trách nhiệm nghề nghiệp.',
        color: '#5B3A29',
        copies: 3,
      },
      // === 18 đầu sách đa lĩnh vực tuyển chọn từ kho metaisach.com/ebooks ===
      {
        isbn: '978-6049680014',
        title: 'Kinh Tế Học (Economics)',
        author: 'David Begg, Stanley Fischer, Rudiger Dornbusch',
        publisher: 'NXB Thống Kê',
        year: 2018,
        cat: catIds.ktql,
        shelf: 'Kệ G1-01',
        desc: 'Giáo trình kinh tế học vi mô và vĩ mô nền tảng về cung cầu, thị trường, lạm phát và tăng trưởng.',
        color: '#1E3A5F',
        copies: 3,
      },
      {
        isbn: '978-6049820021',
        title: 'Kinh Tế Học Vĩ Mô',
        author: 'N. Gregory Mankiw',
        publisher: 'NXB Hồng Đức',
        year: 2020,
        cat: catIds.ktql,
        shelf: 'Kệ G1-02',
        desc: 'Phân tích thu nhập quốc dân, chính sách tiền tệ, tài khóa và chu kỳ kinh tế hiện đại.',
        color: '#0F1D32',
        copies: 3,
      },
      {
        isbn: '978-6041140035',
        title: 'Chiến Tranh Tiền Tệ',
        author: 'Tống Hồng Binh',
        publisher: 'NXB Trẻ',
        year: 2019,
        cat: catIds.ktql,
        shelf: 'Kệ G1-03',
        desc: 'Lịch sử hình thành ngân hàng trung ương, hệ thống tài chính quốc tế và các cuộc khủng hoảng tiền tệ.',
        color: '#7C5C32',
        copies: 3,
      },
      {
        isbn: '978-6041170049',
        title: 'Cha Giàu Cha Nghèo',
        author: 'Robert T. Kiyosaki',
        publisher: 'NXB Trẻ',
        year: 2021,
        cat: catIds.ktql,
        shelf: 'Kệ G1-04',
        desc: 'Tư duy tài chính cá nhân, phân biệt tài sản và tiêu sản, xây dựng tự do tài chính bền vững.',
        color: '#374151',
        copies: 3,
      },
      {
        isbn: '978-6045990056',
        title: 'Thám Tử Kinh Tế',
        author: 'Tim Harford',
        publisher: 'NXB Lao Động',
        year: 2018,
        cat: catIds.ktql,
        shelf: 'Kệ G1-05',
        desc: 'Giải mã các quy luật kinh tế ẩn sau đời sống hằng ngày bằng tư duy phân tích sắc bén.',
        color: '#2C4A3E',
        copies: 3,
      },
      {
        isbn: '978-6045740068',
        title: 'Lịch Sử Các Học Thuyết Kinh Tế',
        author: 'Mai Ngọc Cường',
        publisher: 'NXB Chính Trị Quốc Gia',
        year: 2019,
        cat: catIds.ktql,
        shelf: 'Kệ G1-06',
        desc: 'Hệ thống hóa các trường phái tư tưởng kinh tế từ trọng thương, cổ điển đến hiện đại.',
        color: '#5B3A29',
        copies: 3,
      },
      {
        isbn: '978-6045890073',
        title: 'Đắc Nhân Tâm',
        author: 'Dale Carnegie',
        publisher: 'NXB Tổng Hợp TP.HCM',
        year: 2020,
        cat: catIds.kynang,
        shelf: 'Kệ F1-02',
        desc: 'Nghệ thuật ứng xử, lắng nghe, thấu hiểu và truyền cảm hứng để thu phục lòng người.',
        color: '#1E3A5F',
        copies: 3,
      },
      {
        isbn: '978-6047750085',
        title: 'Tư Duy Nhanh Và Chậm',
        author: 'Daniel Kahneman',
        publisher: 'NXB Thế Giới',
        year: 2021,
        cat: catIds.kynang,
        shelf: 'Kệ F1-03',
        desc: 'Khám phá hai hệ thống tư duy chi phối quyết định con người và các thiên kiến nhận thức.',
        color: '#0F1D32',
        copies: 3,
      },
      {
        isbn: '978-6047780099',
        title: 'Thay Đổi Tí Hon, Hiệu Quả Bất Ngờ (Atomic Habits)',
        author: 'James Clear',
        publisher: 'NXB Thế Giới',
        year: 2022,
        cat: catIds.kynang,
        shelf: 'Kệ F1-04',
        desc: 'Phương pháp xây dựng thói quen tốt và loại bỏ thói quen xấu bằng những cải thiện 1% mỗi ngày.',
        color: '#7C5C32',
        copies: 3,
      },
      {
        isbn: '978-6045880104',
        title: '7 Thói Quen Hiệu Quả',
        author: 'Stephen R. Covey',
        publisher: 'NXB Tổng Hợp TP.HCM',
        year: 2019,
        cat: catIds.kynang,
        shelf: 'Kệ F1-05',
        desc: 'Bảy nguyên tắc vàng giúp làm chủ bản thân, hợp tác hiệu quả và phát triển lãnh đạo.',
        color: '#374151',
        copies: 3,
      },
      {
        isbn: '978-6049910111',
        title: 'Những Đòn Tâm Lý Trong Thuyết Phục',
        author: 'Robert B. Cialdini',
        publisher: 'NXB Công Thương',
        year: 2021,
        cat: catIds.kynang,
        shelf: 'Kệ F1-06',
        desc: 'Sáu nguyên lý tâm lý học hành vi giải thích vì sao con người đồng ý trong giao tiếp.',
        color: '#2C4A3E',
        copies: 3,
      },
      {
        isbn: '978-6046280120',
        title: 'Tâm Lý Học Đại Cương',
        author: 'Nguyễn Quang Uẩn',
        publisher: 'NXB ĐHQG Hà Nội',
        year: 2019,
        cat: catIds.kynang,
        shelf: 'Kệ F1-07',
        desc: 'Giáo trình cơ sở về hoạt động nhận thức, nhân cách, tình cảm và ý chí trong tâm lý học.',
        color: '#5B3A29',
        copies: 3,
      },
      {
        isbn: '978-6042180139',
        title: 'Dế Mèn Phiêu Lưu Ký',
        author: 'Tô Hoài',
        publisher: 'NXB Kim Đồng',
        year: 2020,
        cat: catIds.vhvn,
        shelf: 'Kệ H1-01',
        desc: 'Tác phẩm văn học thiếu nhi kinh điển của Việt Nam về hành trình trưởng thành và tình bạn.',
        color: '#2C4A3E',
        copies: 3,
      },
      {
        isbn: '978-6049940147',
        title: 'Số Đỏ',
        author: 'Vũ Trọng Phụng',
        publisher: 'NXB Văn Học',
        year: 2019,
        cat: catIds.vhvn,
        shelf: 'Kệ H1-02',
        desc: 'Tiểu thuyết trào phúng xuất sắc phê phán xã hội tư sản thành thị Việt Nam trước 1945.',
        color: '#7C5C32',
        copies: 3,
      },
      {
        isbn: '978-6049940154',
        title: 'Tắt Đèn',
        author: 'Ngô Tất Tố',
        publisher: 'NXB Văn Học',
        year: 2018,
        cat: catIds.vhvn,
        shelf: 'Kệ H1-03',
        desc: 'Kiệt tác văn học hiện thực phê phán phản ánh thân phận người nông dân dưới chế độ sưu thuế.',
        color: '#374151',
        copies: 3,
      },
      {
        isbn: '978-6049920169',
        title: 'Nhà Giả Kim',
        author: 'Paulo Coelho',
        publisher: 'NXB Hội Nhà Văn',
        year: 2020,
        cat: catIds.vhtg,
        shelf: 'Kệ I1-01',
        desc: 'Câu chuyện triết lý về chàng chăn cừu Santiago trên hành trình theo đuổi vận mệnh cá nhân.',
        color: '#1E3A5F',
        copies: 3,
      },
      {
        isbn: '978-6049920176',
        title: 'Hoàng Tử Bé',
        author: 'Antoine de Saint-Exupéry',
        publisher: 'NXB Hội Nhà Văn',
        year: 2021,
        cat: catIds.vhtg,
        shelf: 'Kệ I1-02',
        desc: 'Áng văn giàu chất thơ về tình bạn, trách nhiệm và cách nhìn thế giới bằng trái tim.',
        color: '#0F1D32',
        copies: 3,
      },
      {
        isbn: '978-6047740185',
        title: 'Lịch Sử Việt Nam — Từ Nguồn Gốc Đến Năm 1884',
        author: 'Nguyễn Khắc Viện',
        publisher: 'NXB Thế Giới',
        year: 2018,
        cat: catIds.lsdt,
        shelf: 'Kệ J1-01',
        desc: 'Công trình biên khảo toàn diện tiến trình dựng nước và giữ nước qua các triều đại Việt Nam.',
        color: '#5B3A29',
        copies: 3,
      },
    ];

    const insertCopy = db.prepare(
      `INSERT INTO book_copies (book_id, barcode, condition, status, acquired_at)
     VALUES (?, ?, 'GOOD', 'AVAILABLE', ?)`
    );

    const bookIds: number[] = [];
    const copyIdsByBook: number[][] = [];
    let barcodeSeq = 1;

    for (let idx = 0; idx < booksData.length; idx++) {
      const b = booksData[idx];
      const coverPrice = idx < 12 ? 150_000 : 120_000 + ((idx - 12) % 6) * 25_000;
      const bookId = Number(
        insertBook.run(b.isbn, b.title, b.author, b.publisher, b.year, b.cat, b.shelf, b.desc, b.color, '', coverPrice)
          .lastInsertRowid
      );
      bookIds.push(bookId);
      const copies: number[] = [];
      for (let i = 0; i < b.copies; i++) {
        const barcode = `TLU-BK-${String(barcodeSeq++).padStart(3, '0')}`;
        const copyId = Number(insertCopy.run(bookId, barcode, addDaysIso(today, -120)).lastInsertRowid);
        copies.push(copyId);
      }
      copyIdsByBook.push(copies);
    }

    // 14 phiếu mượn mẫu đa dạng trạng thái
    const insertLoan = db.prepare(
      `INSERT INTO loans (loan_code, reader_id, copy_id, librarian_id, borrowed_at, due_date, returned_at, renew_count, status, note)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    );
    const updateCopyStatus = db.prepare('UPDATE book_copies SET status = ? WHERE id = ?');

    // PM-2026-0001: sv01 mượn Clean Code #0 (còn 5 ngày -> Demo Gia hạn)
    const cleanCodeCopy0 = copyIdsByBook[2][0];
    insertLoan.run(
      'PM-2026-0001',
      sv01Id,
      cleanCodeCopy0,
      libId,
      addDaysIso(today, -9),
      addDaysIso(today, 5),
      null,
      0,
      'ACTIVE',
      'Phiếu mẫu demo gia hạn trực tuyến'
    );
    updateCopyStatus.run('BORROWED', cleanCodeCopy0);

    // PM-2026-0002: sv01 mượn Sethi #0 (quá hạn 5 ngày -> Demo Trả sách tính phạt)
    const sethiCopy0 = copyIdsByBook[1][0];
    insertLoan.run(
      'PM-2026-0002',
      sv01Id,
      sethiCopy0,
      libId,
      addDaysIso(overdue5Date, -14),
      overdue5Date,
      null,
      0,
      'ACTIVE',
      'Phiếu mẫu demo trả sách quá hạn 5 ngày'
    );
    updateCopyStatus.run('BORROWED', sethiCopy0);

    // PM-2026-0003: sv01 mượn Design Patterns #0 (gia hạn 2/2 -> chặn gia hạn)
    const dpCopy0 = copyIdsByBook[3][0];
    insertLoan.run(
      'PM-2026-0003',
      sv01Id,
      dpCopy0,
      libId,
      addDaysIso(today, -18),
      addDaysIso(today, 10),
      null,
      2,
      'ACTIVE',
      'Đã gia hạn tối đa 2 lần'
    );
    updateCopyStatus.run('BORROWED', dpCopy0);

    // PM-2026-0004: sv02 mượn Clean Architecture #0 (0 bản sẵn sàng -> sv01 đặt trước)
    const cleanArchCopy0 = copyIdsByBook[4][0];
    insertLoan.run(
      'PM-2026-0004',
      sv02Id,
      cleanArchCopy0,
      libId,
      addDaysIso(today, -4),
      addDaysIso(today, 10),
      null,
      0,
      'ACTIVE',
      'Bản sao duy nhất đang được mượn'
    );
    updateCopyStatus.run('BORROWED', cleanArchCopy0);

    // PM-2026-0005: sv02 trả CLRS #0 trễ 3 ngày -> PAID 15.000đ
    const clrsCopy0 = copyIdsByBook[8][0];
    const loan05Id = Number(
      insertLoan.run(
        'PM-2026-0005',
        sv02Id,
        clrsCopy0,
        libId,
        addDaysIso(today, -30),
        addDaysIso(today, -16),
        addDaysIso(today, -13),
        0,
        'RETURNED',
        'Đã hoàn tất trả sách'
      ).lastInsertRowid
    );

    // PM-2026-0006: sv03 mượn Sommerville #0 (ACTIVE, còn 8 ngày)
    const somCopy0 = copyIdsByBook[0][0];
    insertLoan.run(
      'PM-2026-0006',
      sv03Id,
      somCopy0,
      lib2Id,
      addDaysIso(today, -6),
      addDaysIso(today, 8),
      null,
      0,
      'ACTIVE',
      'Mượn phục vụ đồ án môn CNPM'
    );
    updateCopyStatus.run('BORROWED', somCopy0);

    // PM-2026-0007: sv04 mượn DDD #0 (ACTIVE, quá hạn 9 ngày)
    const dddCopy0 = copyIdsByBook[5][0];
    insertLoan.run(
      'PM-2026-0007',
      sv04Id,
      dddCopy0,
      lib2Id,
      addDaysIso(overdue9Date, -14),
      overdue9Date,
      null,
      0,
      'ACTIVE',
      'Cần nhắc bạn đọc trả sách quá hạn'
    );
    updateCopyStatus.run('BORROWED', dddCopy0);

    // PM-2026-0008: sv05 trả Copilot #0 đúng hạn
    insertLoan.run(
      'PM-2026-0008',
      sv05Id,
      copyIdsByBook[10][0],
      lib3Id,
      addDaysIso(today, -20),
      addDaysIso(today, -6),
      addDaysIso(today, -7),
      0,
      'RETURNED',
      'Trả trước hạn 1 ngày'
    );

    // PM-2026-0009: sv06 trả Database #0 trễ 7 ngày -> PAID 35.000đ
    const loan09Id = Number(
      insertLoan.run(
        'PM-2026-0009',
        sv06Id,
        copyIdsByBook[6][0],
        lib2Id,
        addDaysIso(today, -32),
        addDaysIso(today, -18),
        addDaysIso(today, -11),
        0,
        'RETURNED',
        'Đã nộp đủ phí phạt tại quầy'
      ).lastInsertRowid
    );

    // PM-2026-0010: sv08 trả DDIA #0 trễ 8 ngày -> UNPAID 45.000đ
    const loan10Id = Number(
      insertLoan.run(
        'PM-2026-0010',
        sv08Id,
        copyIdsByBook[7][0],
        lib3Id,
        addDaysIso(today, -28),
        addDaysIso(today, -14),
        addDaysIso(today, -6),
        0,
        'RETURNED',
        'Chưa thanh toán phí phạt quá hạn 8 ngày'
      ).lastInsertRowid
    );

    // PM-2026-0011: sv09 mượn Clean Code #1 (ACTIVE, quá hạn 3 ngày)
    const cleanCodeCopy1 = copyIdsByBook[2][1];
    insertLoan.run(
      'PM-2026-0011',
      sv09Id,
      cleanCodeCopy1,
      libId,
      addDaysIso(overdue3Date, -14),
      overdue3Date,
      null,
      0,
      'ACTIVE',
      'Quá hạn 3 ngày'
    );
    updateCopyStatus.run('BORROWED', cleanCodeCopy1);

    // PM-2026-0012: sv11 trả Pragmatic Programmer #0 trễ 2 ngày -> WAIVED 10.000đ
    const loan12Id = Number(
      insertLoan.run(
        'PM-2026-0012',
        sv11Id,
        copyIdsByBook[11][0],
        lib3Id,
        addDaysIso(today, -24),
        addDaysIso(today, -10),
        addDaysIso(today, -8),
        0,
        'RETURNED',
        'Miễn phạt do lý do y tế có giấy xác nhận'
      ).lastInsertRowid
    );

    // PM-2026-0013: sv12 trả Sommerville #1 đúng hạn
    insertLoan.run(
      'PM-2026-0013',
      sv12Id,
      copyIdsByBook[0][1],
      lib2Id,
      addDaysIso(today, -16),
      addDaysIso(today, -2),
      addDaysIso(today, -3),
      0,
      'RETURNED',
      'Hoàn tất từ phiếu đặt trước'
    );

    // PM-2026-0014: sv14 mượn Learning TypeScript & React #0 (ACTIVE, đã gia hạn 1/2 lần)
    const tsCopy0 = copyIdsByBook[9][0];
    insertLoan.run(
      'PM-2026-0014',
      sv14Id,
      tsCopy0,
      lib3Id,
      addDaysIso(today, -10),
      addDaysIso(today, 11),
      null,
      1,
      'ACTIVE',
      'Đã gia hạn trực tuyến lần 1'
    );
    updateCopyStatus.run('BORROWED', tsCopy0);

    // 4 khoản phí phạt đủ 3 trạng thái: PAID (15k + 35k), UNPAID (45k), WAIVED (10k)
    const insertFine = db.prepare(
      `INSERT INTO fines (loan_id, days_late, amount, reason, status, paid_at)
     VALUES (?, ?, ?, ?, ?, ?)`
    );
    insertFine.run(loan05Id, 3, 15000, '3 ngày đầu x 5.000đ', 'PAID', addDaysIso(today, -13));
    insertFine.run(loan09Id, 7, 35000, '7 ngày đầu x 5.000đ', 'PAID', addDaysIso(today, -11));
    insertFine.run(
      loan10Id,
      8,
      45000,
      '7 ngày đầu x 5.000đ + 1 ngày tiếp x 10.000đ',
      'UNPAID',
      null
    );
    insertFine.run(loan12Id, 2, 10000, '2 ngày đầu x 5.000đ', 'WAIVED', addDaysIso(today, -8));

    // 4 phiếu đặt trước mẫu (PENDING hàng đợi FIFO, FULFILLED, CANCELLED)
    const insertResv = db.prepare(
      `INSERT INTO reservations (reader_id, book_id, held_copy_id, reserved_at, expires_at, status)
     VALUES (?, ?, NULL, ?, ?, ?)`
    );
    insertResv.run(sv02Id, bookIds[3], addDaysIso(today, -2), addDaysIso(today, 28), 'PENDING');
    insertResv.run(sv05Id, bookIds[3], addDaysIso(today, -1), addDaysIso(today, 29), 'PENDING');
    insertResv.run(sv12Id, bookIds[0], addDaysIso(today, -18), addDaysIso(today, 12), 'FULFILLED');
    insertResv.run(sv13Id, bookIds[2], addDaysIso(today, -5), addDaysIso(today, 25), 'CANCELLED');

    // 10 nhật ký hoạt động đa dạng từ Admin và các Thủ thư
    const insertAudit = db.prepare(
      `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, detail)
     VALUES (?, ?, ?, ?, ?)`
    );
    insertAudit.run(adminId, 'SEED_SYSTEM', 'system', 0, 'Khởi tạo dữ liệu mẫu hệ thống QLThuVien (320 tài khoản, 30 đầu sách, 90 bản sao)');
    insertAudit.run(admin2Id, 'UPDATE_USER_STATUS', 'user', sv15Id, 'Khóa tài khoản A45115 (Tạ Đức Anh) do bảo lưu học tập');
    insertAudit.run(libId, 'ISSUE_LOAN', 'loan', 1, 'Cấp phiếu mượn PM-2026-0001 cho sinh viên Lê Văn Hùng');
    insertAudit.run(libId, 'COLLECT_FINE', 'fine', 1, 'Thu phí phạt 15.000đ cho phiếu PM-2026-0005 (Phạm Thu Thảo)');
    insertAudit.run(lib2Id, 'ISSUE_LOAN', 'loan', 6, 'Cấp phiếu mượn PM-2026-0006 cho sinh viên Trần Quốc Bảo');
    insertAudit.run(lib2Id, 'COLLECT_FINE', 'fine', 2, 'Thu phí phạt 35.000đ cho phiếu PM-2026-0009 (Đặng Minh Châu)');
    insertAudit.run(lib3Id, 'RETURN_LOAN', 'loan', 10, 'Trả sách phiếu PM-2026-0010 - Phạt 45.000đ chưa thanh toán');
    insertAudit.run(lib3Id, 'WAIVE_FINE', 'fine', 4, 'Miễn phí phạt 10.000đ cho sinh viên Trịnh Hải Yến');
    insertAudit.run(sv14Id, 'RENEW_LOAN', 'loan', 14, 'Gia hạn lần 1 phiếu PM-2026-0014');
    insertAudit.run(sv05Id, 'CREATE_RESERVATION', 'reservation', 2, 'Đặt trước đầu sách "Design Patterns"');

    // Khởi tạo cấu hình quy định mặc định trong system_settings
    const insertSetting = db.prepare(
      `INSERT OR REPLACE INTO system_settings (key, value) VALUES (?, ?)`
    );
    const defaultSettings: Record<string, string> = {
      max_active_loans: '5',
      default_loan_days: '14',
      renew_extra_days: '7',
      max_renew_count: '2',
      reservation_hold_days: '3',
      fine_tier1_rate: '5000',
      fine_tier2_rate: '10000',
      fine_tier3_rate: '15000',
      max_fine_cap: '200000',
      lost_compensation_pct: '100',
    };
    for (const [k, v] of Object.entries(defaultSettings)) {
      insertSetting.run(k, v);
    }

    db.exec('COMMIT');
    return { seeded: true };
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}
