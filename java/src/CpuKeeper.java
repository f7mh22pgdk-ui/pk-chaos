import java.util.ArrayList;

// ============================================================
// [extends + overriding] CPU 골키퍼
//  - 상대가 지금까지 찬 방향 기록(ArrayList)을 보고 많이 찬 쪽을 예측
//  - 3D 웹 버전의 CPU AI(사람 슛 습관 학습)를 단순화한 것
// ============================================================
public class CpuKeeper extends Keeper {
    private final ArrayList<Direction> opponentShots;   // 상대 슛 기록 (Scoreboard 와 공유)

    CpuKeeper(String name, int side, ArrayList<Direction> opponentShots) {
        super(name, side);
        this.opponentShots = opponentShots;
    }

    @Override
    Direction decide() {
        if (choice == null) {
            choice = Math.random() < 0.45 ? favorite() : Direction.random();
        }
        return choice;
    }

    // 상대가 가장 많이 찬 방향 (기록이 없으면 무작위)
    private Direction favorite() {
        if (opponentShots.isEmpty()) return Direction.random();
        int[] count = new int[Direction.values().length];
        for (Direction d : opponentShots) {        // 향상된 for 문 (enhanced for loop)
            count[d.ordinal()]++;
        }
        int best = 0;
        for (int i = 1; i < count.length; i++) {
            if (count[i] > count[best]) best = i;
        }
        return Direction.values()[best];
    }
}
