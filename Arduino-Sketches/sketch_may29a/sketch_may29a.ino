#define servoPin 4
#define trigPin1 8
#define echoPin1 9
#define trigPin2 6
#define echoPin2 5
#include <Servo.h>
long duration, distance, rightSensor, leftSensor;
int motorDegree = 0;
unsigned long current , previous ;
Servo servo;
void setup()
{
  Serial.begin (115200);
  pinMode(trigPin1, OUTPUT);
  pinMode(echoPin1, INPUT);
  pinMode(trigPin2, OUTPUT);
  pinMode(echoPin2, INPUT);
  servo.attach(servoPin);
  servo.write(0);
}

int minim(int a, int b) {
  return a < b ? a : b;
}

void loop()
{
  current = millis();
  leftSensor = getSensorDistance(trigPin1, echoPin1);
  rightSensor = getSensorDistance(trigPin2, echoPin2);
//  if(current - previous >= 50){
//    if(rightSensor < 20)
//    {
//      servo.write(rightSensor*9);
//    }
//    previous=current;
//  }
  servo.write(minim(int(180 * float(leftSensor / 1000)), 180));
  
  Serial.print("L: ");
  Serial.print(leftSensor);
  Serial.print(" R: ");
  Serial.println(rightSensor);
  if (Serial.available())
  {
    char cmd = Serial.read();
    switch (cmd)
    {
      case 'm':
        motorDegree = Serial.parseInt();
        if(motorDegree >=0 && motorDegree <=180) {
          servo.write(motorDegree);
        }
        break;
      
      default: break;
    }
  }
}




long getSensorDistance(int trigPin, int echoPin)
{
  digitalWrite(trigPin, LOW);
  delayMicroseconds(2); //waits to avoid collision in serial monitor
  digitalWrite(trigPin, HIGH);
  delayMicroseconds(10); //keep the trigger on to generate pulse
  digitalWrite(trigPin, LOW);
  duration = pulseIn(echoPin, HIGH); // If pulse reached the receiver echoPin become high, then pulseIn() returns the time taken by the pulse to reach the receiver
  distance = (duration/2) / 29.1;  // we divide by 2 because the sound travel to the object and back, so the distance to the object is half the distance traveled by the sound
  return distance;
}
