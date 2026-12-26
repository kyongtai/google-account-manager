import Foundation
import AppKit
import Combine
@MainActor final class AccountViewModel: ObservableObject {
    @Published var accounts: [Account] = []
    @Published var searchText = ""
    @Published var errorMessage: String?
    @Published var showingEditor = false
    @Published var editingAccount: Account?
    private var database: AccountDatabase?
    init() {
        do { database = try AccountDatabase(); reload() }
        catch { errorMessage = error.localizedDescription }
    }
    var filteredAccounts: [Account] {
        guard !searchText.isEmpty else { return accounts }
        return accounts.filter { $0.email.localizedCaseInsensitiveContains(searchText) ||
            $0.alias.localizedCaseInsensitiveContains(searchText) || $0.memo.localizedCaseInsensitiveContains(searchText) }
    }
    func reload() {
        do { accounts = try database?.all() ?? [] }
        catch { errorMessage = error.localizedDescription }
    }
    func save(_ account: Account, password: String?) {
        do {
            try database?.save(account)
            if let password, !password.isEmpty { try KeychainStore.save(password: password, for: account.email) }
            reload()
        } catch { errorMessage = error.localizedDescription }
    }
    func delete(_ account: Account) {
        do { try database?.delete(id: account.id); try KeychainStore.deletePassword(for: account.email); reload() }
        catch { errorMessage = error.localizedDescription }
    }
    func openSignup() { NSWorkspace.shared.open(URL(string: "https://accounts.google.com/signup")!) }
    func openAccount() { NSWorkspace.shared.open(URL(string: "https://myaccount.google.com/")!) }
}
