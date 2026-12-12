import java.awt.event.KeyEvent;

// ============================================================
// 승부차기 규칙 (판정, 차례 교대, 승패)
//  - 선수들을 부모 타입(Kicker, Keeper, Player)으로 다룸 → 다형성
//  - 사람인지 CPU인지는 몰라도 decide() 만 부르면 됨
// ============================================================
public class PenaltyGame {
    static final int ROUNDS = 5;                       // 기본 5번씩

    private final Kicker[] kickers = new Kicker[3];   // [1] = P1, [2] = P2 (0번은 안 씀)
    private final Keeper[] keepers = new Keeper[3];
    final Scoreboard board = new Scoreboard();
    private int kickingSide = 1;

    // [constructor overloading] 1인/2인 모드로 만들기
    PenaltyGame(boolean onePlayer) {
        int[] p1Keys = {KeyEvent.VK_A, KeyEvent.VK_S, KeyEvent.VK_D};
        int[] p2Keys = {KeyEvent.VK_LEFT, KeyEvent.VK_DOWN, KeyEvent.VK_RIGHT};
        kickers[1] = new HumanKicker("P1", 1, p1Keys, "A / S / D");
        keepers[1] = new HumanKeeper("P1", 1, p1Keys, "A / S / D");
        if (onePlayer) {
            kickers[2] = new CpuKicker("CPU", 2);
            keepers[2] = new CpuKeeper("CPU", 2, board.shots1);   // P1 슛 기록을 보고 예측
        } else {
            kickers[2] = new HumanKicker("P2", 2, p2Keys, "← / ↓ / →");
            keepers[2] = new HumanKeeper("P2", 2, p2Keys, "← / ↓ / →");
        }
        board.setNames(kickers[1].getName(), kickers[2].getName());
    }

    // [constructor overloading] 선수를 직접 넣어서 만들기 (CPU끼리 테스트할 때 사용)
    PenaltyGame(Kicker k1, Keeper g1, Kicker k2, Keeper g2) {
        kickers[1] = k1; keepers[1] = g1;
        kickers[2] = k2; keepers[2] = g2;
        board.setNames(k1.getName(), k2.getName());
    }

    // CPU 키퍼는 상대 슛 기록(board)이 필요해서 게임을 만든 뒤에 넣음
    void setKeepers(Keeper g1, Keeper g2) {
        keepers[1] = g1;
        keepers[2] = g2;
    }

    Kicker currentKicker() { return kickers[kickingSide]; }

    Keeper currentKeeper() { return keepers[3 - kickingSide]; }

    // 이번 차례에 움직이는 두 선수 - 배열 타입은 부모 클래스 Player
    Player[] activePlayers() {
        return new Player[] {currentKicker(), currentKeeper()};
    }

    int getKickingSide() { return kickingSide; }

    // 골라인에 도착한 순간의 판정
    Result judge(Ball ball, Keeper keeper) {
        double dx = ball.getTargetX() - Ball.SPOT_X;
        if (ball.getTargetH() > Goal.BAR_HEIGHT) return Result.MISS;          // 크로스바 위
        if (Math.abs(dx) > Goal.HALF_WIDTH + 6) return Result.MISS;           // 골대 밖
        if (Math.abs(dx) > Goal.HALF_WIDTH - 8) return Result.POST;           // 골대 맞음

        Direction dive = keeper.getChoice() == null ? Direction.CENTER : keeper.getChoice();
        double reachX = Ball.SPOT_X + dive.sign() * 150;                       // 키퍼 손이 닿는 곳
        boolean covered = Math.abs(reachX - ball.getTargetX()) < 70;
        if (!covered) return Result.GOAL;
        // 강한 슛이 구석으로 오면 손끝에 맞고 굴절돼 들어갈 수 있음 (3D 버전 규칙과 동일)
        if (ball.getPower() > 0.82 && dive != Direction.CENTER && Math.random() < 0.35) return Result.GOAL;
        return Result.SAVE;
    }

    // 결과 기록 후 차례 교대 - 끝난 경기에 또 기록하면 예외
    void record(Result r, Direction shot) throws GameOverException {
        if (isOver()) throw new GameOverException("이미 끝난 경기입니다.");
        board.record(kickingSide, r, shot);
        kickingSide = 3 - kickingSide;
    }

    boolean isOver() {
        int k1 = board.kicks(1), k2 = board.kicks(2);
        int g1 = board.goals(1), g2 = board.goals(2);
        if (k1 <= ROUNDS && k2 <= ROUNDS) {
            if (g1 + (ROUNDS - k1) < g2) return true;   // 남은 차례를 다 넣어도 못 따라잡음
            if (g2 + (ROUNDS - k2) < g1) return true;
            if (k1 == ROUNDS && k2 == ROUNDS) return g1 != g2;
            return false;
        }
        return k1 == k2 && g1 != g2;                    // 서든데스
    }

    int winner() {
        return board.goals(1) > board.goals(2) ? 1 : 2;
    }

    String winnerName() {
        return kickers[winner()].getName();
    }

    void resetTurn() {
        for (Player p : activePlayers()) p.clearChoice();
        currentKicker().resetPose();
        currentKeeper().resetPose();
    }
}
