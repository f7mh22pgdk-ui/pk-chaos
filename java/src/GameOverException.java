// ============================================================
// [extends Exception] 경기가 끝났는데 또 차려고 할 때 던지는 예외
//  - 수업 예제 Account.withdraw() 의 throw new Exception(...) 활용
// ============================================================
public class GameOverException extends Exception {
    GameOverException(String message) {
        super(message);
    }
}
