import bcrypt from 'bcryptjs';
import { DatabaseSync } from 'node:sqlite';
import { calculateLateFine } from '../../domain/fineCalculator.js';
import { addDaysIso } from '../../domain/loanPolicy.js';

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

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

export function seedDatabase(db: DatabaseSync, forceReset = false): { seeded: boolean } {
  if (forceReset) {
    db.exec(`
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
    return { seeded: false };
  }

  const today = getTodayIso();
  const overdueDueDate = findDueDateExactlyDaysLate(today, 5);

  const adminHash = bcrypt.hashSync('Admin@123', 10);
  const libHash = bcrypt.hashSync('ThuThu@123', 10);
  const readerHash = bcrypt.hashSync('SinhVien@123', 10);

  const insertUser = db.prepare(
    `INSERT INTO users (member_code, full_name, email, password_hash, role, phone, status)
     VALUES (?, ?, ?, ?, ?, ?, 'ACTIVE')`
  );

  const adminId = Number(
    insertUser.run('AD001', 'Nguyễn Minh Quân', 'admin@thanglong.edu.vn', adminHash, 'ADMIN', '0901000001')
      .lastInsertRowid
  );
  const libId = Number(
    insertUser.run('TT001', 'Trần Thị Lan Anh', 'thuthu@thanglong.edu.vn', libHash, 'LIBRARIAN', '0901000002')
      .lastInsertRowid
  );
  const sv01Id = Number(
    insertUser.run('A45101', 'Lê Văn Hùng', 'sv01@thanglong.edu.vn', readerHash, 'READER', '0912345601')
      .lastInsertRowid
  );
  const sv02Id = Number(
    insertUser.run('A45102', 'Phạm Thu Thảo', 'sv02@thanglong.edu.vn', readerHash, 'READER', '0912345602')
      .lastInsertRowid
  );

  const insertCat = db.prepare(
    'INSERT INTO categories (code, name, description) VALUES (?, ?, ?)'
  );
  const catIds = {
    cnpm: Number(insertCat.run('CNPM', 'Công nghệ phần mềm', 'Quy trình, thiết kế, kiểm thử và bảo trì phần mềm').lastInsertRowid),
    csdl: Number(insertCat.run('CSDL', 'Cơ sở dữ liệu', 'Thiết kế ERD, SQL và hệ quản trị dữ liệu').lastInsertRowid),
    ctdl: Number(insertCat.run('CTDL', 'Thuật toán & Cấu trúc dữ liệu', 'Giải thuật, tối ưu và lập trình cơ bản').lastInsertRowid),
    web: Number(insertCat.run('WEB', 'Phát triển Web', 'Frontend, Backend, REST API và kiến trúc Web').lastInsertRowid),
    ai: Number(insertCat.run('AI', 'Trí tuệ nhân tạo', 'Học máy, LLM và ứng dụng AI').lastInsertRowid),
    kynang: Number(insertCat.run('KNM', 'Kỹ năng & Đạo đức nghề nghiệp', 'Làm việc nhóm, quản trị dự án và đạo đức').lastInsertRowid),
  };

  const insertBook = db.prepare(
    `INSERT INTO books (isbn, title, author, publisher, publish_year, category_id, shelf_location, description, cover_color)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );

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
      color: '#132238',
      copies: 3,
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
      color: '#1E3A5F',
      copies: 2,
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
      copies: 2,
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
      copies: 2,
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
      copies: 2,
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
      copies: 2,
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
      copies: 2,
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
      copies: 2,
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
      copies: 2,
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
      copies: 2,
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
      copies: 2,
    },
  ];

  const insertCopy = db.prepare(
    `INSERT INTO book_copies (book_id, barcode, condition, status, acquired_at)
     VALUES (?, ?, 'GOOD', 'AVAILABLE', ?)`
  );

  const bookIds: number[] = [];
  const copyIdsByBook: number[][] = [];
  let barcodeSeq = 1;

  for (const b of booksData) {
    const bookId = Number(
      insertBook.run(b.isbn, b.title, b.author, b.publisher, b.year, b.cat, b.shelf, b.desc, b.color)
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

  // Tạo các phiếu mượn mẫu phục vụ Demo ngay lập tức
  const insertLoan = db.prepare(
    `INSERT INTO loans (loan_code, reader_id, copy_id, librarian_id, borrowed_at, due_date, returned_at, renew_count, status, note)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
  );
  const updateCopyStatus = db.prepare('UPDATE book_copies SET status = ? WHERE id = ?');

  // Phiếu 1: sv01 mượn Clean Code (book idx 2) - còn 5 ngày đến hạn, renew_count = 0 -> Demo Gia hạn thành công
  const cleanCodeCopy = copyIdsByBook[2][0];
  insertLoan.run(
    'PM-2026-0001',
    sv01Id,
    cleanCodeCopy,
    libId,
    addDaysIso(today, -9),
    addDaysIso(today, 5),
    null,
    0,
    'ACTIVE',
    'Phiếu mẫu demo gia hạn trực tuyến'
  );
  updateCopyStatus.run('BORROWED', cleanCodeCopy);

  // Phiếu 2: sv01 mượn Software Engineering Sethi (book idx 1) - quá hạn đúng 5 ngày -> Demo Trả sách tính phạt 25.000đ
  const sethiCopy = copyIdsByBook[1][0];
  insertLoan.run(
    'PM-2026-0002',
    sv01Id,
    sethiCopy,
    libId,
    addDaysIso(overdueDueDate, -14),
    overdueDueDate,
    null,
    0,
    'ACTIVE',
    'Phiếu mẫu demo trả sách quá hạn 5 ngày'
  );
  updateCopyStatus.run('BORROWED', sethiCopy);

  // Phiếu 3: sv01 mượn Design Patterns (book idx 3) - đã gia hạn 2 lần -> Demo chặn gia hạn lần 3
  const dpCopy = copyIdsByBook[3][0];
  insertLoan.run(
    'PM-2026-0003',
    sv01Id,
    dpCopy,
    libId,
    addDaysIso(today, -18),
    addDaysIso(today, 10),
    null,
    2,
    'ACTIVE',
    'Đã gia hạn tối đa 2 lần'
  );
  updateCopyStatus.run('BORROWED', dpCopy);

  // Phiếu 4: sv02 mượn Clean Architecture (book idx 4, chỉ có 1 bản) -> hết sách để sv01 demo Đặt trước
  const cleanArchCopy = copyIdsByBook[4][0];
  insertLoan.run(
    'PM-2026-0004',
    sv02Id,
    cleanArchCopy,
    libId,
    addDaysIso(today, -4),
    addDaysIso(today, 10),
    null,
    0,
    'ACTIVE',
    'Bản sao duy nhất đang được mượn'
  );
  updateCopyStatus.run('BORROWED', cleanArchCopy);

  // Phiếu 5: Lịch sử đã trả của sv02 trên CLRS (book idx 8) kèm phí phạt đã thanh toán
  const clrsCopy = copyIdsByBook[8][0];
  const returnedLoanId = Number(
    insertLoan.run(
      'PM-2026-0005',
      sv02Id,
      clrsCopy,
      libId,
      addDaysIso(today, -30),
      addDaysIso(today, -16),
      addDaysIso(today, -13),
      0,
      'RETURNED',
      'Đã hoàn tất trả sách'
    ).lastInsertRowid
  );

  db.prepare(
    `INSERT INTO fines (loan_id, reader_id, days_late, amount, reason, status, paid_at)
     VALUES (?, ?, 3, 15000, 'Quá hạn 3 ngày (3 ngày đầu x 5.000đ)', 'PAID', ?)`
  ).run(returnedLoanId, sv02Id, addDaysIso(today, -13));

  // Đặt trước mẫu của sv02 cho cuốn Software Engineering (Sommerville) hoặc giữ PENDING mẫu
  db.prepare(
    `INSERT INTO reservations (reader_id, book_id, reserved_at, expires_at, status)
     VALUES (?, ?, ?, ?, 'PENDING')`
  ).run(sv02Id, bookIds[3], addDaysIso(today, -1), addDaysIso(today, 6));

  // Nhật ký hoạt động khởi tạo
  const insertAudit = db.prepare(
    `INSERT INTO audit_logs (actor_id, action, entity_type, entity_id, detail)
     VALUES (?, ?, ?, ?, ?)`
  );
  insertAudit.run(adminId, 'SEED_SYSTEM', 'system', 0, 'Khởi tạo dữ liệu mẫu hệ thống QLThuVien');
  insertAudit.run(libId, 'ISSUE_LOAN', 'loan', 1, 'Cấp phiếu mượn PM-2026-0001 cho sinh viên Lê Văn Hùng');
  insertAudit.run(libId, 'COLLECT_FINE', 'fine', 1, 'Thu phí phạt 15.000đ cho phiếu PM-2026-0005');

  return { seeded: true };
}
