// ============================================================
// [extends + implements] 사람이 조종하는 키커
//  - 수업 예제 class AppCDInfo extends CDInfo implements Lendable 와 같은 형태
// ============================================================
public class HumanKicker extends Kicker implements Controllable {
    private final int[] keys;       // {왼쪽, 가운데, 오른쪽} 키 코드
    private final String guide;

    HumanKicker(String name, int side, int[] keys, String guide) {
        super(name, side);
        this.keys = keys;
        this.guide = guide;
    }

    // [overriding] 사람은 키를 누를 때까지 기다림 → 누른 방향을 돌려줌
    @Override
    Direction decide() {
        return choice;
    }

    @Override
    public boolean handleKey(int keyCode) {
        Direction[] dirs = Direction.values();
        for (int i = 0; i < keys.length; i++) {
            if (keys[i] == keyCode && choice == null) {
                choice = dirs[i];
                return true;
            }
        }
        return false;
    }

    @Override
    public String keyGuide() { return guide; }
}
