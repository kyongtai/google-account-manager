import Foundation
struct Account: Identifiable, Codable, Hashable {
    var id: Int64
    var email: String
    var alias: String
    var createdAt: Date?
    var status: String
    var memo: String
    static let statuses = ["사용 중", "휴면", "중지", "확인 필요"]
}
