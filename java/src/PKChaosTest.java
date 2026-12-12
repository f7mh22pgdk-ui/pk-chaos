// ============================================================
// 콘솔 테스트 (수업 예제 NumbersTest, C2048Player 처럼 main 에서 객체를 만들어 확인)
//  실행: java PKChaosTest
// ============================================================
public class PKChaosTest {
    public static void main(String[] args) {
        // 1) 다형성: 부모 타입 배열에 서로 다른 자식 객체를 담고 같은 메소드 호출
        Player[] players = {
            new CpuKicker("CPU-A", 1),
            new CpuKeeper("CPU-B", 2, new java.util.ArrayList<Direction>()),
            new HumanKicker("P1", 1, new int[] {65, 83, 68}, "A / S / D")
        };
        System.out.println("== 다형성: 같은 decide() 호출, 다른 동작 ==");
        for (Player p : players) {
            System.out.println(p + " → " + (p.isHuman() ? "키 입력 대기 (" + p.decide() + ")" : p.decide().label()));
        }
        System.out.println("생성된 선수 수 (static playerCount): " + Player.playerCount);

        // 2) CPU 끼리 1000경기 시뮬레이션
        int games = 1000, win1 = 0, kicks = 0, goals = 0, saves = 0, posts = 0, misses = 0, suddenDeath = 0;
        for (int i = 0; i < games; i++) {
            PenaltyGame game = new PenaltyGame(new CpuKicker("A", 1), null, new CpuKicker("B", 2), null);
            game.setKeepers(new CpuKeeper("A", 1, game.board.shots2), new CpuKeeper("B", 2, game.board.shots1));
            Ball ball = new Ball();
            int guard = 0;
            while (!game.isOver() && guard++ < 100) {
                game.resetTurn();
                Kicker k = game.currentKicker();
                Keeper g = game.currentKeeper();
                ball.shoot(k.decide(), k.getPower());
                g.decide();
                Result r = game.judge(ball, g);
                try {
                    game.record(r, k.getChoice());
                } catch (GameOverException e) {
                    System.out.println("예외: " + e.getMessage());
                }
                kicks++;
                switch (r) {
                    case GOAL: goals++; break;
                    case SAVE: saves++; break;
                    case POST: posts++; break;
                    default: misses++;
                }
            }
            if (game.board.kicks(1) > PenaltyGame.ROUNDS) suddenDeath++;
            if (game.winner() == 1) win1++;
        }
        System.out.println();
        System.out.println("== CPU 대 CPU " + games + "경기 ==");
        System.out.printf("골 %.1f%%  선방 %.1f%%  골대 %.1f%%  실축 %.1f%%%n",
                100.0 * goals / kicks, 100.0 * saves / kicks, 100.0 * posts / kicks, 100.0 * misses / kicks);
        System.out.printf("선축 승률 %.1f%%  서든데스 %.1f%%%n", 100.0 * win1 / games, 100.0 * suddenDeath / games);

        // 3) 예외 처리: 끝난 경기에 또 기록하면 GameOverException
        PenaltyGame g = new PenaltyGame(true);
        try {
            for (int i = 0; i < 20; i++) g.record(i % 2 == 0 ? Result.GOAL : Result.SAVE, Direction.LEFT);
        } catch (GameOverException e) {
            System.out.println();
            System.out.println("== 예외 처리 ==");
            System.out.println("잡은 예외: " + e.getMessage() + " (점수 " + g.board.goals(1) + ":" + g.board.goals(2) + ")");
        }
    }
}
