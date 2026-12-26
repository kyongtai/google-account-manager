import SwiftUI
struct ContentView: View {
    @StateObject private var model = AccountViewModel()
    var body: some View {
        VStack(spacing: 0) {
            HStack {
                VStack(alignment: .leading, spacing: 4) {
                    Text("Google Account Manager").font(.title2.bold())
                    Text("계정 정보는 이 Mac에만 저장됩니다.").foregroundStyle(.secondary)
                }
                Spacer()
                Button("Google 가입 페이지") { model.openSignup() }
                Button("Google 계정") { model.openAccount() }
                Button("업데이트") { startAppUpdate() }
                Button { model.editingAccount = nil; model.showingEditor = true }
                    label: { Label("계정 추가", systemImage: "plus") }.buttonStyle(.borderedProminent)
            }.padding()
            HStack {
                Image(systemName: "magnifyingglass").foregroundStyle(.secondary)
                TextField("이메일, 별칭, 메모 검색", text: $model.searchText).textFieldStyle(.plain)
            }.padding(10).background(.quaternary, in: RoundedRectangle(cornerRadius: 8)).padding(.horizontal)
            if model.filteredAccounts.isEmpty {
                ContentUnavailableView("등록된 계정이 없습니다", systemImage: "person.crop.circle",
                    description: Text("계정 추가를 눌러 직접 관리할 계정을 등록하세요."))
                    .frame(maxWidth: .infinity, maxHeight: .infinity)
            } else {
                List {
                    ForEach(model.filteredAccounts) { account in
                        HStack(spacing: 12) {
                            Image(systemName: "person.crop.circle.fill").font(.title2).foregroundStyle(.secondary)
                            VStack(alignment: .leading, spacing: 3) {
                                Text(account.alias.isEmpty ? account.email : account.alias).fontWeight(.medium)
                                Text(account.email).font(.caption).foregroundStyle(.secondary)
                            }
                            Spacer()
                            Text(account.status).font(.caption).padding(.horizontal, 8).padding(.vertical, 4)
                                .background(.quaternary, in: Capsule())
                            Menu {
                                Button("수정") { model.editingAccount = account; model.showingEditor = true }
                                Button("삭제", role: .destructive) { model.delete(account) }
                            } label: { Image(systemName: "ellipsis") }.menuStyle(.borderlessButton)
                        }.padding(.vertical, 4)
                    }
                }.listStyle(.inset)
            }
            HStack {
                Text("\(model.accounts.count)개 계정").foregroundStyle(.secondary)
                Spacer()
                Text("오프라인 사용 가능").foregroundStyle(.secondary)
            }.font(.caption).padding()
        }
        .frame(minWidth: 680, minHeight: 460)
        .sheet(isPresented: $model.showingEditor) {
            AccountEditor(account: model.editingAccount) { model.save($0, password: $1) }
        }
        .alert("오류", isPresented: Binding(get: { model.errorMessage != nil }, set: { if !$0 { model.errorMessage = nil } })) {
            Button("확인", role: .cancel) { model.errorMessage = nil }
        } message: { Text(model.errorMessage ?? "") }
    }

    private func startAppUpdate() {
        let home = FileManager.default.homeDirectoryForCurrentUser
        let repoURL = home.appendingPathComponent("google-account-manager", isDirectory: true)
        let scriptURL = repoURL.appendingPathComponent("scripts/update_app.sh")
        guard FileManager.default.fileExists(atPath: scriptURL.path) else {
            model.errorMessage = "업데이트용 프로젝트 폴더를 찾을 수 없습니다. ~/google-account-manager 경로에 프로젝트가 설치되어 있는지 확인하세요."
            return
        }
        do {
            let logURL = home.appendingPathComponent("Library/Logs/GoogleAccountManager-update.log")
            FileManager.default.createFile(atPath: logURL.path, contents: nil)
            let output = try FileHandle(forWritingTo: logURL)
            let process = Process()
            process.executableURL = URL(fileURLWithPath: "/bin/bash")
            process.arguments = [scriptURL.path]
            process.currentDirectoryURL = repoURL
            process.standardOutput = output
            process.standardError = output
            try process.run()
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.7) {
                NSApp.terminate(nil)
            }
        } catch {
            model.errorMessage = "업데이트를 시작하지 못했습니다: \\(error.localizedDescription)"
        }
    }
}
private struct AccountEditor: View {
    @Environment(\.dismiss) private var dismiss
    @State private var email: String
    @State private var alias: String
    @State private var status: String
    @State private var memo: String
    @State private var password = ""
    private let original: Account?
    let onSave: (Account, String?) -> Void
    init(account: Account?, onSave: @escaping (Account, String?) -> Void) {
        original = account; self.onSave = onSave
        _email = State(initialValue: account?.email ?? "")
        _alias = State(initialValue: account?.alias ?? "")
        _status = State(initialValue: account?.status ?? "사용 중")
        _memo = State(initialValue: account?.memo ?? "")
    }
    var body: some View {
        VStack(alignment: .leading, spacing: 14) {
            Text(original == nil ? "계정 추가" : "계정 수정").font(.title2.bold())
            TextField("Google 이메일", text: $email)
            TextField("별칭 (선택)", text: $alias)
            Picker("상태", selection: $status) { ForEach(Account.statuses, id: \.self) { Text($0) } }
            SecureField("비밀번호 (선택, Keychain 저장)", text: $password)
            TextField("메모", text: $memo, axis: .vertical).lineLimit(3...5)
            HStack {
                Spacer()
                Button("취소") { dismiss() }
                Button("저장") {
                    let item = Account(id: original?.id ?? 0,
                        email: email.trimmingCharacters(in: .whitespacesAndNewlines),
                        alias: alias, createdAt: original?.createdAt ?? Date(), status: status, memo: memo)
                    onSave(item, password); dismiss()
                }.buttonStyle(.borderedProminent).disabled(!email.contains("@"))
            }
        }.padding(24).frame(width: 420)
    }
}
