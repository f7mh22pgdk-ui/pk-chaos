// ============================================================
// [interface] 키보드로 조종할 수 있는 선수
//  - 사람이 조종하는 HumanKicker, HumanKeeper 만 구현(implements)
//  - CPU 선수는 구현하지 않음 → instanceof 로 사람/CPU 구분
// ============================================================
public interface Controllable {
    // 이 선수의 키인지 확인하고, 맞으면 방향을 정한 뒤 true 반환
    boolean handleKey(int keyCode);

    // 조작 안내 문구 (예: "A / S / D")
    String keyGuide();
}
