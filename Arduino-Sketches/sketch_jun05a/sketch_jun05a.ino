// Define the pin connected to the LED
#include<Arduino.h>

const int ledPin = 13; 

void setup() {
  // Initialize the digital pin as an output
  pinMode(ledPin, OUTPUT);
}

void loop() {
  digitalWrite(ledPin, HIGH);   // Turn the LED ON (HIGH is the voltage level)
  delay(1000);                  // Wait for 1000 milliseconds (1 second)
  digitalWrite(ledPin, LOW);    // Turn the LED OFF by making the voltage LOW
  delay(1000);                  // Wait for 1 second
}
