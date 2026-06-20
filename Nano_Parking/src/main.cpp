// #include <Arduino.h>
// #include "UartProtocol.h"
// #include "ultrasonics.h"
// #include "servos.h"

// UartProtocol uart(Serial, 9600);

// void setup() {
//     uart.begin();

//     delay(1000);
//     uart.send("RD");
// }

// void loop() {
//     uart.update();

//     if (uart.hasMessage()) {
//         const char* msg = uart.getMessage();

//         if (strcmp(msg, "EU") == 0) {
            
//         }
//         else if (strcmp(msg, "ED") == 0) {
//             // entry down / inchide bariera de intrare
//         }
//         else if (strcmp(msg, "XU") == 0) {
//             // exit up / deschide bariera de iesire
//         }
//         else if (strcmp(msg, "XD") == 0) {
//             // exit down / inchide bariera de iesire
//         }
//     }

//     // Cand vrei sa ceri OCR:
//     // uart.send("EO");
//     // uart.send("XO");
// }


#include<Arduino.h>
#include "lcd.h"

void setup()
{
    lcd_init();
    LcdMessage msg = { LCD_LAYOUT_AVAILABLE_SPOTS, 5, "TM 06 EHL" };
    lcd_message(&msg);          
}

void loop()                      
{

}