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

    // 130 đầu sách (30 đầu sách gốc + 100 đầu sách nổi tiếng bổ sung đều vào 10 thể loại)
    // Lưu ý: giữ nguyên 12 đầu sách đầu tiên (Design Patterns & Clean Architecture 1 bản) để khớp kịch bản Demo & Test.
    interface SeedBookItem {
      isbn: string;
      olIsbn?: string;
      title: string;
      author: string;
      publisher: string;
      year: number;
      cat: number;
      shelf: string;
      desc: string;
      color: string;
      copies: number;
      price?: number;
    }

    const booksData: SeedBookItem[] = [
      {
        isbn: '978-0133943030',
        olIsbn: '9780133943030',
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
        olIsbn: '9781108497114',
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
        olIsbn: '9780132350884',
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
        olIsbn: '9780201633610',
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
        olIsbn: '9780134494166',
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
        olIsbn: '9780321125217',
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
        olIsbn: '9780133970777',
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
        olIsbn: '9781449373320',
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
        olIsbn: '9780262046305',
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
        olIsbn: '9781098156152',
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
        olIsbn: '9781805121234',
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
        olIsbn: '9780201616224',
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
        olIsbn: '9781319105990',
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
        olIsbn: '9781612680194',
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
        olIsbn: '9780349425771',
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
        olIsbn: '9780671027032',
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
        olIsbn: '9780374533557',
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
        olIsbn: '9780735211292',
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
        olIsbn: '9781982137274',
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
        olIsbn: '9780061241895',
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
        olIsbn: '9780062315007',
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
        olIsbn: '9780156012195',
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
      // === 100 đầu sách nổi tiếng bổ sung (10 quyển/thể loại x 10 thể loại) ===
      // 1. Công nghệ phần mềm (CNPM) — 10 quyển
      {
        isbn: '978-0134757599',
        olIsbn: '9780134757599',
        title: 'Refactoring: Improving the Design of Existing Code',
        author: 'Martin Fowler',
        publisher: 'Addison-Wesley',
        year: 2018,
        cat: catIds.cnpm,
        shelf: 'Kệ A2-02',
        desc: 'Kỹ thuật tái cấu trúc mã nguồn từng bước an toàn, giữ nguyên hành vi và nâng cao khả năng bảo trì.',
        color: '#1E3A5F',
        copies: 3,
        price: 245_000,
      },
      {
        isbn: '978-0735619678',
        olIsbn: '9780735619678',
        title: 'Code Complete (2nd Edition)',
        author: 'Steve McConnell',
        publisher: 'Microsoft Press',
        year: 2004,
        cat: catIds.cnpm,
        shelf: 'Kệ A2-03',
        desc: 'Cẩm nang toàn diện về thiết kế lớp, cấu trúc điều khiển, kiểm thử và chất lượng xây dựng phần mềm.',
        color: '#0F4C5C',
        copies: 3,
        price: 260_000,
      },
      {
        isbn: '978-0201835953',
        olIsbn: '9780201835953',
        title: 'The Mythical Man-Month',
        author: 'Frederick P. Brooks Jr.',
        publisher: 'Addison-Wesley',
        year: 1995,
        cat: catIds.cnpm,
        shelf: 'Kệ A2-04',
        desc: 'Tiểu luận kinh điển về quản lý dự án phần mềm, định luật Brooks và kiến trúc toàn vẹn hệ thống.',
        color: '#5B3A29',
        copies: 2,
        price: 185_000,
      },
      {
        isbn: '978-1736049112',
        olIsbn: '9781736049112',
        title: 'A Philosophy of Software Design',
        author: 'John Ousterhout',
        publisher: 'Yaknyam Press',
        year: 2021,
        cat: catIds.cnpm,
        shelf: 'Kệ A2-05',
        desc: 'Phương pháp giảm độ phức tạp phần mềm thông qua module sâu, che giấu thông tin và giao diện rõ ràng.',
        color: '#312E81',
        copies: 3,
        price: 175_000,
      },
      {
        isbn: '978-0131177055',
        olIsbn: '9780131177055',
        title: 'Working Effectively with Legacy Code',
        author: 'Michael Feathers',
        publisher: 'Prentice Hall',
        year: 2004,
        cat: catIds.cnpm,
        shelf: 'Kệ A2-06',
        desc: 'Chiến lược tách phụ thuộc và viết kiểm thử đặc trưng để cải tiến hệ thống kế thừa an toàn.',
        color: '#7C2D12',
        copies: 2,
        price: 210_000,
      },
      {
        isbn: '978-0321127426',
        olIsbn: '9780321127426',
        title: 'Patterns of Enterprise Application Architecture',
        author: 'Martin Fowler',
        publisher: 'Addison-Wesley',
        year: 2002,
        cat: catIds.cnpm,
        shelf: 'Kệ A2-07',
        desc: 'Bộ mẫu kiến trúc doanh nghiệp: Repository, Unit of Work, Domain Model và Data Mapper.',
        color: '#2C3E50',
        copies: 2,
        price: 240_000,
      },
      {
        isbn: '978-0321146533',
        olIsbn: '9780321146533',
        title: 'Test-Driven Development: By Example',
        author: 'Kent Beck',
        publisher: 'Addison-Wesley',
        year: 2002,
        cat: catIds.cnpm,
        shelf: 'Kệ A2-08',
        desc: 'Chu trình Red-Green-Refactor kinh điển giúp định hình thiết kế linh hoạt qua kiểm thử đơn vị.',
        color: '#1B4332',
        copies: 3,
        price: 165_000,
      },
      {
        isbn: '978-1492082798',
        olIsbn: '9781492082798',
        title: 'Building Microservices (2nd Edition)',
        author: 'Sam Newman',
        publisher: "O'Reilly Media",
        year: 2021,
        cat: catIds.cnpm,
        shelf: 'Kệ A3-01',
        desc: 'Thiết kế, phân rã dịch vụ, giao tiếp bất đồng bộ, triển khai và quan sát hệ thống microservice.',
        color: '#7F1D1D',
        copies: 3,
        price: 255_000,
      },
      {
        isbn: '978-1491918890',
        olIsbn: '9781491918890',
        title: 'Site Reliability Engineering',
        author: 'Betsy Beyer, Chris Jones, Jennifer Petoff',
        publisher: "O'Reilly Media",
        year: 2016,
        cat: catIds.cnpm,
        shelf: 'Kệ A3-02',
        desc: 'Kinh nghiệm vận hành hệ thống quy mô lớn của Google với SLO, ngân sách lỗi và tự động hóa.',
        color: '#374151',
        copies: 2,
        price: 230_000,
      },
      {
        isbn: '978-0596007126',
        olIsbn: '9780596007126',
        title: 'Head First Design Patterns',
        author: 'Eric Freeman, Elisabeth Robson',
        publisher: "O'Reilly Media",
        year: 2020,
        cat: catIds.cnpm,
        shelf: 'Kệ A3-03',
        desc: 'Giải thích trực quan và sinh động các mẫu thiết kế hướng đối tượng thực chiến trong phát triển phần mềm.',
        color: '#4A1D96',
        copies: 3,
        price: 220_000,
      },

      // 2. Cơ sở dữ liệu (CSDL) — 10 quyển
      {
        isbn: '978-0078022159',
        olIsbn: '9780078022159',
        title: 'Database System Concepts (7th Edition)',
        author: 'Abraham Silberschatz, Henry F. Korth, S. Sudarshan',
        publisher: 'McGraw-Hill',
        year: 2019,
        cat: catIds.csdl,
        shelf: 'Kệ B1-03',
        desc: 'Giáo trình chuẩn quốc tế về mô hình quan hệ, SQL, lập chỉ mục B+-Tree và điều khiển đồng thời.',
        color: '#1B4332',
        copies: 3,
        price: 265_000,
      },
      {
        isbn: '978-1492080510',
        olIsbn: '9781492080510',
        title: 'Database Internals',
        author: 'Alex Petrov',
        publisher: "O'Reilly Media",
        year: 2019,
        cat: catIds.csdl,
        shelf: 'Kệ B1-04',
        desc: 'Đi sâu vào cấu trúc lưu trữ LSM-Tree, B-Tree, thuật toán đồng thuận Raft/Paxos trong CSDL phân tán.',
        color: '#0F1D32',
        copies: 2,
        price: 245_000,
      },
      {
        isbn: '978-0321884497',
        olIsbn: '9780321884497',
        title: 'SQL Antipatterns: Avoiding the Pitfalls of Database Programming',
        author: 'Bill Karwin',
        publisher: 'Pragmatic Bookshelf',
        year: 2010,
        cat: catIds.csdl,
        shelf: 'Kệ B1-05',
        desc: 'Nhận diện và khắc phục những lỗi thiết kế lược đồ, truy vấn và bảo mật SQL phổ biến.',
        color: '#7C2D12',
        copies: 3,
        price: 185_000,
      },
      {
        isbn: '978-1492057611',
        olIsbn: '9781492057611',
        title: 'Learning SQL (3rd Edition)',
        author: 'Alan Beaulieu',
        publisher: "O'Reilly Media",
        year: 2020,
        cat: catIds.csdl,
        shelf: 'Kệ B1-06',
        desc: 'Thực hành truy vấn SQL từ cơ bản đến nâng cao: JOIN, CTE, hàm cửa sổ và tối ưu câu lệnh.',
        color: '#1E3A5F',
        copies: 3,
        price: 175_000,
      },
      {
        isbn: '978-1492097105',
        olIsbn: '9781492097105',
        title: 'High Performance MySQL (4th Edition)',
        author: 'Silvia Botros, Jeremy Tinley',
        publisher: "O'Reilly Media",
        year: 2021,
        cat: catIds.csdl,
        shelf: 'Kệ B2-01',
        desc: 'Tối ưu chỉ mục, kế hoạch thực thi EXPLAIN, nhân bản và mở rộng hiệu năng MySQL thực tế.',
        color: '#0F4C5C',
        copies: 2,
        price: 240_000,
      },
      {
        isbn: '978-1484288757',
        olIsbn: '9781484288757',
        title: 'PostgreSQL 14 Internals',
        author: 'Egor Rogov',
        publisher: 'Postgres Professional',
        year: 2023,
        cat: catIds.csdl,
        shelf: 'Kệ B2-02',
        desc: 'Khám phá cơ chế MVCC, bộ đệm chia sẻ, VACUUM, khóa và lập lịch truy vấn trong PostgreSQL.',
        color: '#2C3E50',
        copies: 2,
        price: 235_000,
      },
      {
        isbn: '978-0471200246',
        olIsbn: '9780471200246',
        title: 'The Data Warehouse Toolkit (3rd Edition)',
        author: 'Ralph Kimball, Margy Ross',
        publisher: 'Wiley',
        year: 2013,
        cat: catIds.csdl,
        shelf: 'Kệ B2-03',
        desc: 'Tài liệu nền tảng về mô hình hóa dữ liệu đa chiều, lược đồ hình sao và kho dữ liệu doanh nghiệp.',
        color: '#5B3A29',
        copies: 2,
        price: 250_000,
      },
      {
        isbn: '978-1492054405',
        olIsbn: '9781492054405',
        title: 'MongoDB: The Definitive Guide (3rd Edition)',
        author: 'Shannon Bradshaw, Eoin Brazil, Kristina Chodorow',
        publisher: "O'Reilly Media",
        year: 2019,
        cat: catIds.csdl,
        shelf: 'Kệ B2-04',
        desc: 'Thiết kế tài liệu, aggregation pipeline, sharding và replica set cho cơ sở dữ liệu NoSQL.',
        color: '#2C4A3E',
        copies: 2,
        price: 215_000,
      },
      {
        isbn: '978-1617295980',
        olIsbn: '9781617295980',
        title: 'Seven Databases in Seven Weeks',
        author: 'Luc Perkins, Eric Redmond, Jim R. Wilson',
        publisher: 'Pragmatic Bookshelf',
        year: 2018,
        cat: catIds.csdl,
        shelf: 'Kệ B2-05',
        desc: 'So sánh thực tiễn 7 hệ CSDL tiêu biểu từ quan hệ, đồ thị, cột đến tài liệu và khóa-giá trị.',
        color: '#374151',
        copies: 2,
        price: 190_000,
      },
      {
        isbn: '978-1491944295',
        olIsbn: '9781491944295',
        title: 'SQL Pocket Guide (4th Edition)',
        author: 'Alice Zhao',
        publisher: "O'Reilly Media",
        year: 2021,
        cat: catIds.csdl,
        shelf: 'Kệ B2-06',
        desc: 'Sổ tay tra cứu nhanh cú pháp SQL chuẩn trên SQLite, PostgreSQL, MySQL, Oracle và SQL Server.',
        color: '#3F4E4F',
        copies: 3,
        price: 135_000,
      },

      // 3. Thuật toán & Cấu trúc dữ liệu (CTDL) — 10 quyển
      {
        isbn: '978-0321573513',
        olIsbn: '9780321573513',
        title: 'Algorithms (4th Edition)',
        author: 'Robert Sedgewick, Kevin Wayne',
        publisher: 'Addison-Wesley',
        year: 2011,
        cat: catIds.ctdl,
        shelf: 'Kệ C1-02',
        desc: 'Giáo trình kinh điển về sắp xếp, tìm kiếm, đồ thị và xử lý chuỗi kèm cài đặt minh họa.',
        color: '#312E81',
        copies: 3,
        price: 255_000,
      },
      {
        isbn: '978-1617292231',
        olIsbn: '9781617292231',
        title: 'Grokking Algorithms',
        author: 'Aditya Y. Bhargava',
        publisher: 'Manning',
        year: 2016,
        cat: catIds.ctdl,
        shelf: 'Kệ C1-03',
        desc: 'Giải thích trực quan thuật toán tìm kiếm, đệ quy, BFS/DFS, Dijkstra và quy hoạch động.',
        color: '#0F4C5C',
        copies: 3,
        price: 175_000,
      },
      {
        isbn: '978-3030542559',
        olIsbn: '9783030542559',
        title: 'The Algorithm Design Manual (3rd Edition)',
        author: 'Steven S. Skiena',
        publisher: 'Springer',
        year: 2020,
        cat: catIds.ctdl,
        shelf: 'Kệ C1-04',
        desc: 'Hướng dẫn phân tích và lựa chọn giải thuật tối ưu cho các bài toán tổ hợp và đồ thị thực tiễn.',
        color: '#1E3A5F',
        copies: 2,
        price: 245_000,
      },
      {
        isbn: '978-0984782857',
        olIsbn: '9780984782857',
        title: 'Cracking the Coding Interview (6th Edition)',
        author: 'Gayle Laakmann McDowell',
        publisher: 'CareerCup',
        year: 2015,
        cat: catIds.ctdl,
        shelf: 'Kệ C1-05',
        desc: 'Tuyển tập 189 bài toán cấu trúc dữ liệu, giải thuật và tư duy thiết kế hệ thống cho phỏng vấn kỹ thuật.',
        color: '#7C5C32',
        copies: 3,
        price: 215_000,
      },
      {
        isbn: '978-0300251487',
        olIsbn: '9780300251487',
        title: 'Algorithms to Live By',
        author: 'Brian Christian, Tom Griffiths',
        publisher: 'Henry Holt',
        year: 2016,
        cat: catIds.ctdl,
        shelf: 'Kệ C1-06',
        desc: 'Ứng dụng các bài toán dừng tối ưu, lập lịch và sắp xếp của khoa học máy tính vào đời sống.',
        color: '#4A1D96',
        copies: 3,
        price: 165_000,
      },
      {
        isbn: '978-0201896831',
        olIsbn: '9780201896831',
        title: 'The Art of Computer Programming, Vol. 1',
        author: 'Donald E. Knuth',
        publisher: 'Addison-Wesley',
        year: 1997,
        cat: catIds.ctdl,
        shelf: 'Kệ C2-01',
        desc: 'Bộ bách khoa kinh điển của Donald Knuth về các thuật toán cơ bản, toán học tổ hợp và cây.',
        color: '#0F1D32',
        copies: 2,
        price: 295_000,
      },
      {
        isbn: '978-1718501041',
        olIsbn: '9781718501041',
        title: 'Competitive Programming 4',
        author: 'Steven Halim, Felix Halim, Suhendry Effendy',
        publisher: 'Lulu Press',
        year: 2020,
        cat: catIds.ctdl,
        shelf: 'Kệ C2-02',
        desc: 'Tài liệu rèn luyện lập trình thi đấu ICPC/IOI với Segment Tree, luồng cực đại và hình học tính toán.',
        color: '#7F1D1D',
        copies: 2,
        price: 225_000,
      },
      {
        isbn: '978-1492072690',
        olIsbn: '9781492072690',
        title: 'Data Structures & Algorithms in Python',
        author: 'Michael T. Goodrich, Roberto Tamassia',
        publisher: 'Wiley',
        year: 2013,
        cat: catIds.ctdl,
        shelf: 'Kệ C2-03',
        desc: 'Trình bày cấu trúc ngăn xếp, hàng đợi, cây cân bằng, bảng băm và đồ thị bằng ngôn ngữ Python.',
        color: '#1B4332',
        copies: 3,
        price: 210_000,
      },
      {
        isbn: '978-0262533058',
        olIsbn: '9780262533058',
        title: 'Introduction to the Theory of Computation',
        author: 'Michael Sipser',
        publisher: 'Cengage Learning',
        year: 2012,
        cat: catIds.ctdl,
        shelf: 'Kệ C2-04',
        desc: 'Lý thuyết otomat, máy Turing, khả tính và độ phức tạp tính toán P vs NP.',
        color: '#374151',
        copies: 2,
        price: 220_000,
      },
      {
        isbn: '978-0321573520',
        title: 'Giải Thuật Và Lập Trình',
        author: 'Lê Minh Hoàng',
        publisher: 'NXB Đại Học Sư Phạm',
        year: 2018,
        cat: catIds.ctdl,
        shelf: 'Kệ C2-05',
        desc: 'Giáo trình kinh điển tiếng Việt về quay lui, nhánh cận, quy hoạch động và thuật toán đồ thị.',
        color: '#5B3A29',
        copies: 3,
        price: 125_000,
      },

      // 4. Phát triển Web (WEB) — 10 quyển
      {
        isbn: '978-1593279509',
        olIsbn: '9781593279509',
        title: 'Eloquent JavaScript (3rd Edition)',
        author: 'Marijn Haverbeke',
        publisher: 'No Starch Press',
        year: 2018,
        cat: catIds.web,
        shelf: 'Kệ D1-02',
        desc: 'Nhập môn sâu sắc JavaScript hiện đại, lập trình hàm, bất đồng bộ, DOM và Node.js.',
        color: '#7C5C32',
        copies: 3,
        price: 180_000,
      },
      {
        isbn: '978-1491952023',
        olIsbn: '9781491952023',
        title: 'JavaScript: The Definitive Guide (7th Edition)',
        author: 'David Flanagan',
        publisher: "O'Reilly Media",
        year: 2020,
        cat: catIds.web,
        shelf: 'Kệ D1-03',
        desc: 'Tài liệu tham chiếu chuẩn về ECMAScript, Promise, Module, Web API và tối ưu trình duyệt.',
        color: '#0F4C5C',
        copies: 2,
        price: 255_000,
      },
      {
        isbn: '978-1098130527',
        olIsbn: '9781098130527',
        title: 'Learning React (2nd Edition)',
        author: 'Alex Banks, Eve Porcello',
        publisher: "O'Reilly Media",
        year: 2020,
        cat: catIds.web,
        shelf: 'Kệ D1-04',
        desc: 'Xây dựng giao diện React hiện đại với Hooks, quản lý trạng thái và định tuyến ứng dụng.',
        color: '#1E3A5F',
        copies: 3,
        price: 195_000,
      },
      {
        isbn: '978-1839211645',
        olIsbn: '9781839211645',
        title: 'Node.js Design Patterns (3rd Edition)',
        author: 'Mario Casciaro, Luciano Mammino',
        publisher: 'Packt Publishing',
        year: 2020,
        cat: catIds.web,
        shelf: 'Kệ D1-05',
        desc: 'Kiến trúc bất đồng bộ, Stream, EventEmitter và các mẫu thiết kế backend bền vững trên Node.js.',
        color: '#1B4332',
        copies: 3,
        price: 235_000,
      },
      {
        isbn: '978-1118008188',
        olIsbn: '9781118008188',
        title: 'HTML and CSS: Design and Build Websites',
        author: 'Jon Duckett',
        publisher: 'Wiley',
        year: 2011,
        cat: catIds.web,
        shelf: 'Kệ D1-06',
        desc: 'Hướng dẫn trực quan thiết kế bố cục web chuẩn ngữ nghĩa HTML5, CSS3 và Responsive Design.',
        color: '#2C3E50',
        copies: 3,
        price: 185_000,
      },
      {
        isbn: '978-1617294747',
        olIsbn: '9781617294747',
        title: 'CSS in Depth',
        author: 'Keith J. Grant',
        publisher: 'Manning',
        year: 2018,
        cat: catIds.web,
        shelf: 'Kệ D2-01',
        desc: 'Làm chủ Flexbox, CSS Grid, Custom Properties, Cascade và hiệu năng kết xuất giao diện.',
        color: '#4A1D96',
        copies: 2,
        price: 195_000,
      },
      {
        isbn: '978-0321965516',
        olIsbn: '9780321965516',
        title: "Don't Make Me Think, Revisited",
        author: 'Steve Krug',
        publisher: 'New Riders',
        year: 2014,
        cat: catIds.web,
        shelf: 'Kệ D2-02',
        desc: 'Nguyên lý thiết kế trải nghiệm người dùng (UX) và kiểm thử tính khả dụng cho ứng dụng Web.',
        color: '#9A3412',
        copies: 3,
        price: 155_000,
      },
      {
        isbn: '978-1718500440',
        olIsbn: '9781718500440',
        title: 'Effective TypeScript (2nd Edition)',
        author: 'Dan Vanderkam',
        publisher: "O'Reilly Media",
        year: 2024,
        cat: catIds.web,
        shelf: 'Kệ D2-03',
        desc: '83 lời khuyên thực chiến giúp tận dụng hệ thống kiểu mạnh mẽ của TypeScript không lỗi runtime.',
        color: '#0F1D32',
        copies: 3,
        price: 205_000,
      },
      {
        isbn: '978-1492078005',
        olIsbn: '9781492078005',
        title: 'Designing Web APIs',
        author: 'Brenda Jin, Saurabh Sahni, Amir Shevat',
        publisher: "O'Reilly Media",
        year: 2018,
        cat: catIds.web,
        shelf: 'Kệ D2-04',
        desc: 'Thiết kế RESTful API nhất quán, phân trang, xác thực JWT, giới hạn tốc độ và tài liệu OpenAPI.',
        color: '#374151',
        copies: 2,
        price: 190_000,
      },
      {
        isbn: '978-1718502697',
        olIsbn: '9781718502697',
        title: 'Web Security for Developers',
        author: 'Malcolm McDonald',
        publisher: 'No Starch Press',
        year: 2020,
        cat: catIds.web,
        shelf: 'Kệ D2-05',
        desc: 'Phòng chống XSS, CSRF, SQL Injection, băm mật khẩu an toàn và kiểm soát truy cập trên Web.',
        color: '#7F1D1D',
        copies: 3,
        price: 185_000,
      },

      // 5. Trí tuệ nhân tạo (AI) — 10 quyển
      {
        isbn: '978-0134610993',
        olIsbn: '9780134610993',
        title: 'Artificial Intelligence: A Modern Approach (4th Edition)',
        author: 'Stuart Russell, Peter Norvig',
        publisher: 'Pearson',
        year: 2020,
        cat: catIds.ai,
        shelf: 'Kệ E1-02',
        desc: 'Giáo trình hàng đầu thế giới về tác tử thông minh, tìm kiếm, suy luận xác suất và học máy.',
        color: '#4A1D96',
        copies: 3,
        price: 290_000,
      },
      {
        isbn: '978-1617296864',
        olIsbn: '9781617296864',
        title: 'Deep Learning with Python (2nd Edition)',
        author: 'François Chollet',
        publisher: 'Manning',
        year: 2021,
        cat: catIds.ai,
        shelf: 'Kệ E1-03',
        desc: 'Xây dựng mạng nơ-ron tích chập, Transformer và mô hình sinh với Keras và TensorFlow.',
        color: '#312E81',
        copies: 3,
        price: 245_000,
      },
      {
        isbn: '978-1098125974',
        olIsbn: '9781098125974',
        title: 'Hands-On Machine Learning (3rd Edition)',
        author: 'Aurélien Géron',
        publisher: "O'Reilly Media",
        year: 2022,
        cat: catIds.ai,
        shelf: 'Kệ E1-04',
        desc: 'Thực hành Scikit-Learn, Keras và PyTorch từ hồi quy, cây quyết định đến mạng sâu.',
        color: '#1E3A5F',
        copies: 3,
        price: 270_000,
      },
      {
        isbn: '978-0262035613',
        olIsbn: '9780262035613',
        title: 'Deep Learning',
        author: 'Ian Goodfellow, Yoshua Bengio, Aaron Courville',
        publisher: 'MIT Press',
        year: 2016,
        cat: catIds.ai,
        shelf: 'Kệ E1-05',
        desc: 'Cơ sở toán học và lý thuyết sâu về tối ưu hóa, mạng hồi tiếp và mô hình biểu diễn.',
        color: '#0F1D32',
        copies: 2,
        price: 275_000,
      },
      {
        isbn: '978-0387310732',
        olIsbn: '9780387310732',
        title: 'Pattern Recognition and Machine Learning',
        author: 'Christopher M. Bishop',
        publisher: 'Springer',
        year: 2006,
        cat: catIds.ai,
        shelf: 'Kệ E1-06',
        desc: 'Nền tảng suy luận Bayes, phân loại tuyến tính, SVM và mô hình đồ thị xác suất.',
        color: '#0F4C5C',
        copies: 2,
        price: 260_000,
      },
      {
        isbn: '978-1098136208',
        olIsbn: '9781098136208',
        title: 'Natural Language Processing with Transformers',
        author: 'Lewis Tunstall, Leandro von Werra, Thomas Wolf',
        publisher: "O'Reilly Media",
        year: 2022,
        cat: catIds.ai,
        shelf: 'Kệ E2-01',
        desc: 'Huấn luyện, tinh chỉnh và triển khai mô hình ngôn ngữ lớn trên hệ sinh thái Hugging Face.',
        color: '#7C2D12',
        copies: 3,
        price: 235_000,
      },
      {
        isbn: '978-0262039246',
        olIsbn: '9780262039246',
        title: 'Reinforcement Learning: An Introduction (2nd Edition)',
        author: 'Richard S. Sutton, Andrew G. Barto',
        publisher: 'MIT Press',
        year: 2018,
        cat: catIds.ai,
        shelf: 'Kệ E2-02',
        desc: 'Quá trình quyết định Markov, Q-Learning, Policy Gradient và học tăng cường sâu.',
        color: '#2C3E50',
        copies: 2,
        price: 245_000,
      },
      {
        isbn: '978-1098107963',
        olIsbn: '9781098107963',
        title: 'Designing Machine Learning Systems',
        author: 'Chip Huyen',
        publisher: "O'Reilly Media",
        year: 2022,
        cat: catIds.ai,
        shelf: 'Kệ E2-03',
        desc: 'Thiết kế vòng đời dữ liệu, đánh giá mô hình, theo dõi trôi dữ liệu và vận hành MLOps.',
        color: '#1B4332',
        copies: 3,
        price: 225_000,
      },
      {
        isbn: '978-1108709286',
        olIsbn: '9781108709286',
        title: 'Mathematics for Machine Learning',
        author: 'Marc Peter Deisenroth, A. Aldo Faisal',
        publisher: 'Cambridge University Press',
        year: 2020,
        cat: catIds.ai,
        shelf: 'Kệ E2-04',
        desc: 'Hệ thống lại đại số tuyến tính, giải tích ma trận và xác suất ứng dụng trực tiếp vào học máy.',
        color: '#5B3A29',
        copies: 2,
        price: 215_000,
      },
      {
        isbn: '978-1593279288',
        olIsbn: '9781593279288',
        title: 'Python Crash Course (3rd Edition)',
        author: 'Eric Matthes',
        publisher: 'No Starch Press',
        year: 2023,
        cat: catIds.ai,
        shelf: 'Kệ E2-05',
        desc: 'Làm chủ Python từ cơ bản đến trực quan hóa dữ liệu và tự động hóa tác vụ AI/Data.',
        color: '#374151',
        copies: 3,
        price: 185_000,
      },

      // 6. Tâm lý & Kỹ năng sống (KNM) — 10 quyển
      {
        isbn: '978-0812981605',
        olIsbn: '9780812981605',
        title: 'Sức Mạnh Của Thói Quen (The Power of Habit)',
        author: 'Charles Duhigg',
        publisher: 'NXB Lao Động',
        year: 2019,
        cat: catIds.kynang,
        shelf: 'Kệ F2-01',
        desc: 'Giải phẫu vòng lặp Gợi ý – Hành vi – Phần thưởng giúp tái lập thói quen cá nhân và tổ chức.',
        color: '#1E3A5F',
        copies: 3,
        price: 160_000,
      },
      {
        isbn: '978-0345539434',
        olIsbn: '9780345539434',
        title: 'Làm Ra Làm, Chơi Ra Chơi (Deep Work)',
        author: 'Cal Newport',
        publisher: 'NXB Thế Giới',
        year: 2020,
        cat: catIds.kynang,
        shelf: 'Kệ F2-02',
        desc: 'Chiến lược tập trung sâu không xao nhãng để tạo giá trị trí tuệ cao trong kỷ nguyên số.',
        color: '#0F1D32',
        copies: 3,
        price: 155_000,
      },
      {
        isbn: '978-0345472328',
        olIsbn: '9780345472328',
        title: 'Tâm Lý Học Thành Công (Mindset)',
        author: 'Carol S. Dweck',
        publisher: 'NXB Lao Động',
        year: 2021,
        cat: catIds.kynang,
        shelf: 'Kệ F2-03',
        desc: 'Sự khác biệt giữa tư duy cố định và tư duy phát triển trong học tập, công việc và lãnh đạo.',
        color: '#2C4A3E',
        copies: 3,
        price: 150_000,
      },
      {
        isbn: '978-0807014271',
        olIsbn: '9780807014271',
        title: 'Đi Tìm Lẽ Sống (Man’s Search for Meaning)',
        author: 'Viktor E. Frankl',
        publisher: 'NXB Tổng Hợp TP.HCM',
        year: 2020,
        cat: catIds.kynang,
        shelf: 'Kệ F2-04',
        desc: 'Chiêm nghiệm tâm lý học hiện sinh về ý nghĩa cuộc sống và nghị lực vượt nghịch cảnh.',
        color: '#5B3A29',
        copies: 3,
        price: 135_000,
      },
      {
        isbn: '978-0062316097',
        olIsbn: '9780062316097',
        title: 'Tuổi Trẻ Đáng Giá Bao Nhiêu',
        author: 'Rosie Nguyễn',
        publisher: 'NXB Hội Nhà Văn',
        year: 2019,
        cat: catIds.kynang,
        shelf: 'Kệ F2-05',
        desc: 'Cẩm nang tự học, trải nghiệm, đọc sách và định hướng bản thân cho sinh viên Việt Nam.',
        color: '#7C5C32',
        copies: 3,
        price: 115_000,
      },
      {
        isbn: '978-0061776182',
        olIsbn: '9780316017930',
        title: 'Những Kẻ Xuất Chúng (Outliers)',
        author: 'Malcolm Gladwell',
        publisher: 'NXB Thế Giới',
        year: 2019,
        cat: catIds.kynang,
        shelf: 'Kệ F2-06',
        desc: 'Giải mã quy luật 10.000 giờ rèn luyện, bối cảnh văn hóa và cơ hội tạo nên thành tựu lớn.',
        color: '#374151',
        copies: 3,
        price: 155_000,
      },
      {
        isbn: '978-1501111105',
        olIsbn: '9781501111105',
        title: 'Vững Tâm Bền Chí (Grit)',
        author: 'Angela Duckworth',
        publisher: 'NXB Lao Động',
        year: 2020,
        cat: catIds.kynang,
        shelf: 'Kệ F3-01',
        desc: 'Chứng minh niềm đam mê dài hạn và sự kiên trì quan trọng hơn tài năng bẩm sinh.',
        color: '#1B4332',
        copies: 2,
        price: 160_000,
      },
      {
        isbn: '978-0385490818',
        olIsbn: '9780553383713',
        title: 'Trí Tuệ Xúc Cảm (Emotional Intelligence)',
        author: 'Daniel Goleman',
        publisher: 'NXB Tri Thức',
        year: 2018,
        cat: catIds.kynang,
        shelf: 'Kệ F3-02',
        desc: 'Vai trò quyết định của tự nhận thức, đồng cảm và quản trị cảm xúc đối với thành công nghề nghiệp.',
        color: '#0F4C5C',
        copies: 2,
        price: 175_000,
      },
      {
        isbn: '978-6049890213',
        title: 'Cà Phê Cùng Tony',
        author: 'Tony Buổi Sáng',
        publisher: 'NXB Trẻ',
        year: 2020,
        cat: catIds.kynang,
        shelf: 'Kệ F3-03',
        desc: 'Những câu chuyện truyền cảm hứng về thái độ sống văn minh, tinh thần cầu tiến và hội nhập.',
        color: '#9A3412',
        copies: 3,
        price: 110_000,
      },
      {
        isbn: '978-0804137386',
        olIsbn: '9780804137386',
        title: 'Lối Sống Tối Giản (Essentialism)',
        author: 'Greg McKeown',
        publisher: 'NXB Công Thương',
        year: 2021,
        cat: catIds.kynang,
        shelf: 'Kệ F3-04',
        desc: 'Nghệ thuật chọn lọc ít nhưng chất lượng để tập trung nguồn lực vào việc thực sự tạo khác biệt.',
        color: '#3F4E4F',
        copies: 2,
        price: 145_000,
      },

      // 7. Kinh tế & Quản lý (KTQL) — 10 quyển
      {
        isbn: '978-0060852580',
        olIsbn: '9780060555665',
        title: 'Nhà Đầu Tư Thông Minh (The Intelligent Investor)',
        author: 'Benjamin Graham',
        publisher: 'NXB Thế Giới',
        year: 2021,
        cat: catIds.ktql,
        shelf: 'Kệ G2-01',
        desc: 'Kinh thánh về đầu tư giá trị, biên an toàn và tâm lý quản trị rủi ro trên thị trường tài chính.',
        color: '#1E3A5F',
        copies: 3,
        price: 210_000,
      },
      {
        isbn: '978-0804139298',
        olIsbn: '9780804139298',
        title: 'Từ Không Đến Một (Zero to One)',
        author: 'Peter Thiel, Blake Masters',
        publisher: 'NXB Trẻ',
        year: 2019,
        cat: catIds.ktql,
        shelf: 'Kệ G2-02',
        desc: 'Triết lý khởi nghiệp công nghệ tạo giá trị đột phá thay vì sao chép mô hình sẵn có.',
        color: '#0F1D32',
        copies: 3,
        price: 145_000,
      },
      {
        isbn: '978-0307887894',
        olIsbn: '9780307887894',
        title: 'Khởi Nghiệp Tinh Gọn (The Lean Startup)',
        author: 'Eric Ries',
        publisher: 'NXB Tổng Hợp TP.HCM',
        year: 2020,
        cat: catIds.ktql,
        shelf: 'Kệ G2-03',
        desc: 'Vòng lặp Xây dựng – Đo lường – Học hỏi giúp kiểm chứng sản phẩm khả dụng tối thiểu nhanh chóng.',
        color: '#2C4A3E',
        copies: 3,
        price: 165_000,
      },
      {
        isbn: '978-0066620992',
        olIsbn: '9780066620992',
        title: 'Từ Tốt Đến Vĩ Đại (Good to Great)',
        author: 'Jim Collins',
        publisher: 'NXB Trẻ',
        year: 2019,
        cat: catIds.ktql,
        shelf: 'Kệ G2-04',
        desc: 'Nghiên cứu thực chứng lý giải cách các doanh nghiệp bứt phá bền vững bằng kỷ luật và con người.',
        color: '#7C2D12',
        copies: 2,
        price: 185_000,
      },
      {
        isbn: '978-1591846444',
        olIsbn: '9781591846444',
        title: 'Bắt Đầu Với Câu Hỏi Tại Sao (Start with Why)',
        author: 'Simon Sinek',
        publisher: 'NXB Lao Động',
        year: 2020,
        cat: catIds.ktql,
        shelf: 'Kệ G2-05',
        desc: 'Mô hình Vòng tròn Vàng truyền cảm hứng lãnh đạo, xây dựng thương hiệu và niềm tin khách hàng.',
        color: '#7C5C32',
        copies: 3,
        price: 155_000,
      },
      {
        isbn: '978-1625274496',
        olIsbn: '9781625274496',
        title: 'Chiến Lược Đại Dương Xanh',
        author: 'W. Chan Kim, Renée Mauborgne',
        publisher: 'NXB Công Thương',
        year: 2020,
        cat: catIds.ktql,
        shelf: 'Kệ G2-06',
        desc: 'Tư duy đổi mới giá trị để kiến tạo thị trường không cạnh tranh thay vì đối đầu trực diện.',
        color: '#0F4C5C',
        copies: 2,
        price: 175_000,
      },
      {
        isbn: '978-0062273208',
        olIsbn: '9780062273208',
        title: 'Gian Nan Chồng Chất Gian Nan (The Hard Thing About Hard Things)',
        author: 'Ben Horowitz',
        publisher: 'NXB Thế Giới',
        year: 2019,
        cat: catIds.ktql,
        shelf: 'Kệ G3-01',
        desc: 'Kinh nghiệm thực chiến xử lý khủng hoảng nhân sự, gọi vốn và điều hành doanh nghiệp công nghệ.',
        color: '#374151',
        copies: 2,
        price: 170_000,
      },
      {
        isbn: '978-0143129790',
        olIsbn: '9780143129790',
        title: 'Nguyên Lý Thịnh Vượng (Principles)',
        author: 'Ray Dalio',
        publisher: 'NXB Thế Giới',
        year: 2021,
        cat: catIds.ktql,
        shelf: 'Kệ G3-02',
        desc: 'Hệ thống nguyên tắc ra quyết định minh bạch và quản trị rủi ro vĩ mô của nhà sáng lập Bridgewater.',
        color: '#5B3A29',
        copies: 2,
        price: 225_000,
      },
      {
        isbn: '978-1107612211',
        olIsbn: '9781107612211',
        title: 'Tại Sao Các Quốc Gia Thất Bại',
        author: 'Daron Acemoglu, James A. Robinson',
        publisher: 'NXB Trẻ',
        year: 2020,
        cat: catIds.ktql,
        shelf: 'Kệ G3-03',
        desc: 'Phân tích vai trò của thể chế chính trị và kinh tế dung hợp trong sự hưng thịnh quốc gia.',
        color: '#2C3E50',
        copies: 2,
        price: 215_000,
      },
      {
        isbn: '978-0804171298',
        olIsbn: '9780804171298',
        title: 'Tâm Lý Học Về Tiền (The Psychology of Money)',
        author: 'Morgan Housel',
        publisher: 'NXB Dân Trí',
        year: 2022,
        cat: catIds.ktql,
        shelf: 'Kệ G3-04',
        desc: 'Hai mươi câu chuyện súc tích về hành vi tài chính, lãi kép, sự khiêm nhường và tự do.',
        color: '#1B4332',
        copies: 3,
        price: 155_000,
      },

      // 8. Văn học Việt Nam (VHVN) — 10 quyển
      {
        isbn: '978-6049940201',
        title: 'Truyện Kiều',
        author: 'Nguyễn Du',
        publisher: 'NXB Văn Học',
        year: 2020,
        cat: catIds.vhvn,
        shelf: 'Kệ H1-04',
        desc: 'Kiệt tác thơ Nôm lục bát bất hủ của đại thi hào Nguyễn Du về thân phận và nhân phẩm con người.',
        color: '#7C2D12',
        copies: 3,
        price: 135_000,
      },
      {
        isbn: '978-6049940202',
        title: 'Chí Phèo',
        author: 'Nam Cao',
        publisher: 'NXB Văn Học',
        year: 2019,
        cat: catIds.vhvn,
        shelf: 'Kệ H1-05',
        desc: 'Tuyển tập truyện ngắn hiện thực sâu sắc về bi kịch tha hóa và khát vọng lương thiện ở nông thôn cũ.',
        color: '#374151',
        copies: 3,
        price: 110_000,
      },
      {
        isbn: '978-6041140203',
        title: 'Đất Rừng Phương Nam',
        author: 'Đoàn Giỏi',
        publisher: 'NXB Kim Đồng',
        year: 2021,
        cat: catIds.vhvn,
        shelf: 'Kệ H1-06',
        desc: 'Hành trình phiêu lưu của cậu bé An qua thiên nhiên hào phóng và con người nghĩa tình vùng Nam Bộ.',
        color: '#1B4332',
        copies: 3,
        price: 120_000,
      },
      {
        isbn: '978-6041140204',
        title: 'Cho Tôi Xin Một Vé Đi Tuổi Thơ',
        author: 'Nguyễn Nhật Ánh',
        publisher: 'NXB Trẻ',
        year: 2020,
        cat: catIds.vhvn,
        shelf: 'Kệ H2-01',
        desc: 'Trang viết trong trẻo gợi nhớ ký ức tuổi thơ hồn nhiên và lời nhắc gìn giữ tâm hồn người lớn.',
        color: '#0F4C5C',
        copies: 3,
        price: 115_000,
      },
      {
        isbn: '978-6041140205',
        title: 'Mắt Biếc',
        author: 'Nguyễn Nhật Ánh',
        publisher: 'NXB Trẻ',
        year: 2021,
        cat: catIds.vhvn,
        shelf: 'Kệ H2-02',
        desc: 'Câu chuyện tình đơn phương man mác buồn gắn liền với ký ức làng Đo Đo bình yên.',
        color: '#1E3A5F',
        copies: 3,
        price: 120_000,
      },
      {
        isbn: '978-6041140206',
        title: 'Cánh Đồng Bất Tận',
        author: 'Nguyễn Ngọc Tư',
        publisher: 'NXB Trẻ',
        year: 2019,
        cat: catIds.vhvn,
        shelf: 'Kệ H2-03',
        desc: 'Tập truyện ngắn mang đậm hơi thở sông nước miền Tây và nỗi niềm nhân thế sâu lắng.',
        color: '#2C4A3E',
        copies: 2,
        price: 115_000,
      },
      {
        isbn: '978-6049940207',
        title: 'Nỗi Buồn Chiến Tranh',
        author: 'Bảo Ninh',
        publisher: 'NXB Trẻ',
        year: 2020,
        cat: catIds.vhvn,
        shelf: 'Kệ H2-04',
        desc: 'Tiểu thuyết chiến tranh nổi tiếng thế giới khắc họa thân phận con người và ký ức hậu chiến.',
        color: '#0F1D32',
        copies: 2,
        price: 145_000,
      },
      {
        isbn: '978-6049940208',
        title: 'Vang Bóng Một Thời',
        author: 'Nguyễn Tuân',
        publisher: 'NXB Văn Học',
        year: 2018,
        cat: catIds.vhvn,
        shelf: 'Kệ H2-05',
        desc: 'Tập truyện ngắn tài hoa tôn vinh nét đẹp văn hóa cổ truyền và nghệ thuật thưởng thức thanh tao.',
        color: '#5B3A29',
        copies: 2,
        price: 125_000,
      },
      {
        isbn: '978-6049940209',
        title: 'Số Phận Và Con Người — Tuyển Tập Truyện Ngắn Thạch Lam',
        author: 'Thạch Lam',
        publisher: 'NXB Văn Học',
        year: 2019,
        cat: catIds.vhvn,
        shelf: 'Kệ H2-06',
        desc: 'Gồm Hai đứa trẻ, Gió lạnh đầu mùa, Dưới bóng hoàng lan giàu chất thơ nhẹ nhàng, nhân ái.',
        color: '#7C5C32',
        copies: 3,
        price: 110_000,
      },
      {
        isbn: '978-6041140210',
        title: 'Tuổi Thơ Dữ Dội',
        author: 'Phùng Quán',
        publisher: 'NXB Kim Đồng',
        year: 2021,
        cat: catIds.vhvn,
        shelf: 'Kệ H3-01',
        desc: 'Khúc tráng ca bi tráng về đội thiếu niên trinh sát nhỏ tuổi bảo vệ thành Huế kháng chiến.',
        color: '#7F1D1D',
        copies: 2,
        price: 145_000,
      },

      // 9. Văn học Thế giới (VHTG) — 10 quyển
      {
        isbn: '978-0060935467',
        olIsbn: '9780060935467',
        title: 'Giết Con Chim Nhại (To Kill a Mockingbird)',
        author: 'Harper Lee',
        publisher: 'NXB Nhã Nam',
        year: 2020,
        cat: catIds.vhtg,
        shelf: 'Kệ I1-03',
        desc: 'Tiểu thuyết đoạt giải Pulitzer về công lý, lòng trắc ẩn và định kiến xã hội qua góc nhìn tuổi thơ.',
        color: '#1E3A5F',
        copies: 3,
        price: 155_000,
      },
      {
        isbn: '978-0451524935',
        olIsbn: '9780451524935',
        title: '1984',
        author: 'George Orwell',
        publisher: 'NXB Hội Nhà Văn',
        year: 2021,
        cat: catIds.vhtg,
        shelf: 'Kệ I1-04',
        desc: 'Kiệt tác phản địa đàng cảnh báo về sự kiểm soát thông tin, ngôn ngữ và tự do cá nhân.',
        color: '#0F1D32',
        copies: 3,
        price: 145_000,
      },
      {
        isbn: '978-0684801223',
        olIsbn: '9780684801223',
        title: 'Ông Già Và Biển Cả',
        author: 'Ernest Hemingway',
        publisher: 'NXB Văn Học',
        year: 2019,
        cat: catIds.vhtg,
        shelf: 'Kệ I1-05',
        desc: 'Biểu tượng bất khuất của con người trước thiên nhiên khốc liệt với nguyên lý tảng băng trôi.',
        color: '#0F4C5C',
        copies: 3,
        price: 115_000,
      },
      {
        isbn: '978-0060883287',
        olIsbn: '9780060883287',
        title: 'Trăm Năm Cô Đơn',
        author: 'Gabriel García Márquez',
        publisher: 'NXB Văn Học',
        year: 2020,
        cat: catIds.vhtg,
        shelf: 'Kệ I1-06',
        desc: 'Đỉnh cao chủ nghĩa hiện thực huyền ảo kể về bảy thế hệ dòng họ Buendía tại làng Macondo.',
        color: '#7C2D12',
        copies: 2,
        price: 195_000,
      },
      {
        isbn: '978-0140449136',
        olIsbn: '9780140449136',
        title: 'Tội Ác Và Hình Phạt',
        author: 'Fyodor Dostoevsky',
        publisher: 'NXB Văn Học',
        year: 2019,
        cat: catIds.vhtg,
        shelf: 'Kệ I2-01',
        desc: 'Phân tích tâm lý sâu thẳm của Raskolnikov về tội lỗi, lương tri và sự cứu rỗi.',
        color: '#374151',
        copies: 2,
        price: 215_000,
      },
      {
        isbn: '978-0375725609',
        olIsbn: '9780375725609',
        title: 'Rừng Na Uy (Norwegian Wood)',
        author: 'Haruki Murakami',
        publisher: 'NXB Hội Nhà Văn',
        year: 2020,
        cat: catIds.vhtg,
        shelf: 'Kệ I2-02',
        desc: 'Bức tranh tinh tế về tuổi trẻ, mất mát và sự trưởng thành tại Tokyo thập niên 1960.',
        color: '#1B4332',
        copies: 3,
        price: 165_000,
      },
      {
        isbn: '978-0140449266',
        olIsbn: '9780140449266',
        title: 'Bá Tước Monte Cristo',
        author: 'Alexandre Dumas',
        publisher: 'NXB Văn Học',
        year: 2018,
        cat: catIds.vhtg,
        shelf: 'Kệ I2-03',
        desc: 'Tiểu thuyết phiêu lưu kinh điển về Edmond Dantès, công lý, sự tha thứ và hy vọng.',
        color: '#5B3A29',
        copies: 2,
        price: 235_000,
      },
      {
        isbn: '978-0141439518',
        olIsbn: '9780141439518',
        title: 'Kiêu Hãnh Và Định Kiến',
        author: 'Jane Austen',
        publisher: 'NXB Văn Học',
        year: 2021,
        cat: catIds.vhtg,
        shelf: 'Kệ I2-04',
        desc: 'Tác phẩm văn học Anh kinh điển về tình yêu, nhân cách và xã hội quý tộc thế kỷ XIX.',
        color: '#4A1D96',
        copies: 3,
        price: 145_000,
      },
      {
        isbn: '978-0142437223',
        olIsbn: '9780142437223',
        title: 'Không Gia Đình',
        author: 'Hector Malot',
        publisher: 'NXB Kim Đồng',
        year: 2020,
        cat: catIds.vhtg,
        shelf: 'Kệ I2-05',
        desc: 'Chuyến du hành đầy gian truân nhưng ấm áp tình người của cậu bé Rémi khắp nước Pháp.',
        color: '#7C5C32',
        copies: 3,
        price: 160_000,
      },
      {
        isbn: '978-0743273565',
        olIsbn: '9780743273565',
        title: 'Đại Gia Gatsby (The Great Gatsby)',
        author: 'F. Scott Fitzgerald',
        publisher: 'NXB Nhã Nam',
        year: 2021,
        cat: catIds.vhtg,
        shelf: 'Kệ I2-06',
        desc: 'Khúc bi ca rực rỡ và chua xót về Giấc mơ Mỹ trong kỷ nguyên nhạc Jazz thập niên 1920.',
        color: '#2C3E50',
        copies: 3,
        price: 130_000,
      },

      // 10. Lịch sử & Triết học (LSDT) — 10 quyển
      {
        isbn: '978-0062316110',
        olIsbn: '9780062316110',
        title: 'Sapiens: Lược Sử Loài Người',
        author: 'Yuval Noah Harari',
        publisher: 'NXB Tri Thức',
        year: 2021,
        cat: catIds.lsdt,
        shelf: 'Kệ J1-02',
        desc: 'Tổng quan 70.000 năm tiến hóa của loài người qua ba cuộc cách mạng Nhận thức, Nông nghiệp và Khoa học.',
        color: '#1E3A5F',
        copies: 3,
        price: 215_000,
      },
      {
        isbn: '978-0062464316',
        olIsbn: '9780062464316',
        title: 'Homo Deus: Lược Sử Tương Lai',
        author: 'Yuval Noah Harari',
        publisher: 'NXB Thế Giới',
        year: 2020,
        cat: catIds.lsdt,
        shelf: 'Kệ J1-03',
        desc: 'Dự phóng những thách thức triết học và đạo đức khi AI, công nghệ sinh học định hình tương lai.',
        color: '#0F1D32',
        copies: 3,
        price: 210_000,
      },
      {
        isbn: '978-0393354324',
        olIsbn: '9780393354324',
        title: 'Súng, Vi Trùng Và Thép (Guns, Germs, and Steel)',
        author: 'Jared Diamond',
        publisher: 'NXB Thế Giới',
        year: 2019,
        cat: catIds.lsdt,
        shelf: 'Kệ J1-04',
        desc: 'Giải thích yếu tố địa lý, sinh thái học quyết định tốc độ phát triển khác biệt giữa các nền văn minh.',
        color: '#2C4A3E',
        copies: 2,
        price: 225_000,
      },
      {
        isbn: '978-0425284629',
        olIsbn: '9780425284629',
        title: 'Thế Giới Sophie (Sophie’s World)',
        author: 'Jostein Gaarder',
        publisher: 'NXB Nhã Nam',
        year: 2020,
        cat: catIds.lsdt,
        shelf: 'Kệ J1-05',
        desc: 'Tiểu thuyết dẫn nhập đầy lôi cuốn đi qua 3.000 năm lịch sử triết học phương Tây.',
        color: '#4A1D96',
        copies: 3,
        price: 195_000,
      },
      {
        isbn: '978-0140449334',
        olIsbn: '9780140449334',
        title: 'Suy Tưởng (Meditations)',
        author: 'Marcus Aurelius',
        publisher: 'NXB Thế Giới',
        year: 2021,
        cat: catIds.lsdt,
        shelf: 'Kệ J1-06',
        desc: 'Nhật ký triết học Khắc kỷ về bản lĩnh nội tâm, bổn phận công dân và sự bình thản trước biến cố.',
        color: '#5B3A29',
        copies: 3,
        price: 145_000,
      },
      {
        isbn: '978-1590302255',
        olIsbn: '9781590302255',
        title: 'Binh Pháp Tôn Tử',
        author: 'Tôn Vũ',
        publisher: 'NXB Hồng Đức',
        year: 2019,
        cat: catIds.lsdt,
        shelf: 'Kệ J2-01',
        desc: 'Mười ba thiên binh pháp phương Đông về mưu lược, thông tin, nắm thời cơ và tránh xung đột vô ích.',
        color: '#7F1D1D',
        copies: 3,
        price: 125_000,
      },
      {
        isbn: '978-6049940301',
        title: 'Việt Nam Sử Lược',
        author: 'Trần Trọng Kim',
        publisher: 'NXB Văn Học',
        year: 2020,
        cat: catIds.lsdt,
        shelf: 'Kệ J2-02',
        desc: 'Bộ thông sử biên soạn bằng chữ Quốc ngữ kinh điển từ thời Hồng Bàng đến đầu thế kỷ XX.',
        color: '#7C5C32',
        copies: 3,
        price: 175_000,
      },
      {
        isbn: '978-6049940302',
        title: 'Đại Việt Sử Ký Toàn Thư (Trọn Bộ)',
        author: 'Ngô Sĩ Liên và các sử thần nhà Lê',
        publisher: 'NXB Khoa Học Xã Hội',
        year: 2019,
        cat: catIds.lsdt,
        shelf: 'Kệ J2-03',
        desc: 'Bộ quốc sử biên niên lớn nhất thời phong kiến ghi chép xuyên suốt lịch sử Đại Việt.',
        color: '#374151',
        copies: 2,
        price: 295_000,
      },
      {
        isbn: '978-0679732259',
        olIsbn: '9780679732259',
        title: 'Câu Chuyện Triết Học (The Story of Philosophy)',
        author: 'Will Durant',
        publisher: 'NXB Tri Thức',
        year: 2020,
        cat: catIds.lsdt,
        shelf: 'Kệ J2-04',
        desc: 'Khắc họa chân dung và tư tưởng các đại triết gia từ Plato, Aristotle đến Kant và Dewey.',
        color: '#312E81',
        copies: 2,
        price: 220_000,
      },
      {
        isbn: '978-0226458120',
        olIsbn: '9780226458120',
        title: 'Cấu Trúc Các Cuộc Cách Mạng Khoa Học',
        author: 'Thomas S. Kuhn',
        publisher: 'NXB Tri Thức',
        year: 2018,
        cat: catIds.lsdt,
        shelf: 'Kệ J2-05',
        desc: 'Khái niệm hệ hình (paradigm shift) giải thích cách tri thức khoa học chuyển hóa qua các thời kỳ.',
        color: '#0F4C5C',
        copies: 2,
        price: 165_000,
      },
    ];

    const insertCopy = db.prepare(
      `INSERT INTO book_copies (book_id, barcode, condition, status, acquired_at)
     VALUES (?, ?, 'GOOD', 'AVAILABLE', ?)`
    );
    const updateBookCover = db.prepare('UPDATE books SET cover_url = ? WHERE id = ?');

    const bookIds: number[] = [];
    const copyIdsByBook: number[][] = [];
    let barcodeSeq = 1;

    for (let idx = 0; idx < booksData.length; idx++) {
      const b = booksData[idx];
      const coverPrice = b.price ?? (idx < 12 ? 150_000 : 120_000 + ((idx - 12) % 6) * 25_000);
      const bookId = Number(
        insertBook.run(b.isbn, b.title, b.author, b.publisher, b.year, b.cat, b.shelf, b.desc, b.color, '', coverPrice)
          .lastInsertRowid
      );
      const resolvedCoverUrl = b.olIsbn
        ? `https://covers.openlibrary.org/b/isbn/${b.olIsbn}-M.jpg?default=false`
        : `/api/books/${bookId}/cover.svg`;
      updateBookCover.run(resolvedCoverUrl, bookId);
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
