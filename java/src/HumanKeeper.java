// ============================================================
// [extends + implements] 사람이 조종하는 골키퍼
// ============================================================
public class HumanKeeper extends Keeper implements Controllable {
    private final int[] keys;
    private final String guide;

    HumanKeeper(String name, int side, int[] keys, String guide) {
        super(name, side);
        this.keys = keys;
        this.guide = guide;
    }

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
