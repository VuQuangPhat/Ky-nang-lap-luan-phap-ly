# Bộ công cụ tư duy (Kỹ năng lập luận pháp lý)

Trang phương pháp của hệ sinh thái (cụm KN, bộ não HT-003; link, ID lấy ở DANH_MUC_NAO). Dữ liệu ở Google Sheet bộ não (tab MUC, NOI_DUNG, CSPL, HUONG_DAN).

## Quy tắc trang
- Sửa nội dung ở Sheet, không sửa cứng trong `index.html`. Bản lưu `<script id="snap">` chỉ dùng khi không đọc được Sheet.
- Sửa CSS phải kiểm lại toàn trang ở 360, 768, 1440, 2560 px (mở hết mục): không tràn ngang, chữ không bị cắt.
- Chỉ đẩy lên GitHub khi anh Phát nói rõ "sửa lên app".

## Bộ đọc chung (LT-09, 25/12/2026): `bo-doc/bo-doc.js`
Bản duy nhất cho mọi trang cụm (KN, DNTM, DS và cụm mới). Trang nạp bằng `<script src="/Ky-nang-lap-luan-phap-ly/bo-doc/bo-doc.js"></script>` (đường dẫn tuyệt đối, cùng nguồn vuquangphat.github.io; giữ đúng chữ hoa tên repo).

Hàm (`window.BoDoc`):
- `doc({sheetId, tabs:{muc:'MUC',nd:'NOI_DUNG',cs:'CSPL',sl:'SUY_LUAN'}, batBuoc:['muc','nd'], snap})` → `{muc, nd, cs, sl, live, ngay}`. Đọc gviz CSV; tab bắt buộc lỗi thì dùng bản lưu; tab khác lỗi hoặc không có cột `id` thì là `[]`.
- `tachO(dong)`: tách ô bảng theo `/\s*\|\s*/`.
- `lienKetSau(openTo)`: mở đúng chỗ theo `#mã` khi tải trang và khi đổi hash. Trang gắn `id` cho nhóm (`.grp`), mục (`details.sec`), khối (`.blk` = mã ND), căn cứ (`tr` = mã CS); dòng suy luận dùng `sl-SL-…` (`#SL-07` cũng mở được).
- Dòng "Liên quan" (trang render): mã trong `lien_quan` có tiền tố cụm (vd `DS:ds-02-bao-dam`) được hiện và thành liên kết sang cụm đó; mã trần không có trên trang thì bị bỏ (đoạn kiểm liệt kê).
- `ganMaCum(root, cumNay)`: chữ `TIEN_TO:mã` (KN, DNTM, DS, TT, BDS, NT, QT) thành liên kết. Cùng cụm thì `#mã`; khác cụm thì tra `CUM_NAO` (mã bộ não) → `url_html` ở DANH_MUC_NAO qua Apps Script chỉ đọc của MASTER BRAIN (lưu tạm 12 giờ trong localStorage `bodoc-danh-muc`). Cụm chưa có trang, hoặc `url_html` chưa phải trang github.io (còn trỏ Sheet): chữ mờ, gạch chấm, `?kiem=1` báo không tìm thấy url_html. Từ 29/12/2026 `CUM_NAO.TT = 'HT-007'`: liên kết sang TT tự sáng khi url_html của HT-007 đổi sang trang to-tung-hinh-su. Từ 29/12/2026 (phiên bản 2026-12-29b) `CUM_NAO.BDS = 'HT-022'` (trang cụm BĐS – xây dựng – dự án, repo bat-dong-san-du-an); liên kết BDS:mã sáng khi url_html của HT-022 là trang github.io. Từ 31/12/2026 (phiên bản 2026-12-31a) `CUM_NAO.NT = 'HT-021'` (trang cụm Nền tảng pháp luật, repo nen-tang-phap-luat); liên kết NT:mã sáng khi url_html của HT-021 là trang github.io.
- `kiem(D, {cum, root})`: đoạn kiểm liên kết gãy. Mở trang với `?kiem=1` (hoặc `#kiem-lien-ket`) để hiện bảng ở đầu trang; kết quả cũng ghi ở console. Kiểm: liên kết `#` trong trang, mã ở `lien_quan`, `can_truoc`, `dung_o`, `SUY_LUAN.nhom/muc`, mã cụm khác (đọc SHEET_ID trong mã trang đích rồi đọc Sheet đích; không được thì dùng bản lưu của trang đích).

Hai chỗ chép lại (ghi rõ để khỏi lệch):
- `CUM_NAO` = bản sao cột `ma_nao` tab CUM (Sheet CC-004). Chỉ là mã, không có link. Đổi tab CUM thì sửa ở đây; đoạn kiểm báo nếu mã không còn trong DANH_MUC_NAO.
- `API_DANH_MUC` = URL Apps Script ở MASTER BRAIN, CAU_HINH khóa `sync_status`. Triển khai lại script thì sửa cả ở đây (ngoài CAU_HINH và index.html repo master-brain-aquarius).

Trang dùng bộ đọc: Công cụ tư duy (KN), Pháp luật kinh doanh (DNTM), Dân sự – hợp đồng (DS) theo khuôn trang cụm; Thương mại quốc tế (QT, từ 25/12/2026) có giao diện riêng, gọi `BoDoc.docSheet` (tab MUC, NOI_DUNG, CSPL, SUY_LUAN từ 26/12/2026) bằng đoạn nạp riêng cuối `index.html` của repo Thuong-mai-Quoc-te; trang sơ đồ `lb-sodo.html` cùng repo dùng `BoDoc.csv` và `BoDoc.objs` để đọc các dòng NOI_DUNG mục lb-sodo (xem CLAUDE.md ở đó). Giữ nguyên tên các hàm xuất này.

Sửa `bo-doc.js` là sửa cả mọi trang dùng nó: tăng `PHIEN_BAN`, chạy thử cả bốn trang và trang sơ đồ Luật Biển (đọc Sheet, bản lưu, không tải được bộ đọc), rồi mở `?kiem=1` trên từng trang sau khi đẩy.

Thêm cụm mới: chép `index.html` của trang Dân sự – hợp đồng, sửa tiêu đề, `SHEET_ID`, `CUM` (cum_id tab CUM), `TABS`, bản lưu; không viết lại phần đọc Sheet.

Trang không tải được `bo-doc.js` vẫn hiện bản lưu (mỗi trang giữ một dòng đổi bản lưu sang đối tượng).

## Lỗi đã gặp
- 2026-12-25 (LT-09): trang này tách ô bảng theo `' | '` nên ô viết `a|b` dồn một cột (lỗi đã sửa ở trang Pháp luật kinh doanh ngày 01/12). Nay dùng `BoDoc.tachO`.
