
# Smart Crop Protection System Against Animal Intrusion

The **Smart Crop Protection System Against Animal Intrusion** is an AI-powered, zone-aware crop protection system designed to detect and respond to animal intrusions before they enter a protected crop area. The system combines **AI-based image analysis, spatial zone detection, automated deterrent actions, real-time notifications, and a web-based monitoring dashboard** to provide an integrated approach to crop protection.

The system is designed to identify five target animal categories: **birds, cows, elephants, monkeys, and pigs (wild boars)**. A custom dataset containing **2,500 annotated images** (500 images per species) was collected and labelled for the research. The AI model was fine-tuned using this dataset and integrated into a dedicated **FastAPI-based AI Service** for image-based animal detection.

A key feature of the system is its **zone-aware detection mechanism**. Each camera is associated with a predefined crop protection zone, and detected animals are spatially classified according to their position relative to the protected area. Based on the detected species, confidence level, and zone position, the system can generate alerts and trigger appropriate deterrent actions.

The system follows a distributed architecture consisting of an **AI Service, Spring Boot backend, MySQL database, React-based frontend, and physical deterrent devices**. The backend manages authentication, camera and zone information, detection records, alerts, and system communication, while the frontend provides real-time monitoring, alert management, camera management, zone configuration, and historical reports.

For physical response, the system supports **Arduino-based deterrent control** for bird detection and **MQTT-based communication** for network-connected deterrent nodes. Notifications can also be generated to inform responsible users about detected animal intrusions.

### Key Features

* AI-based detection of birds, cows, elephants, monkeys, and pigs
* Custom dataset of 2,500 annotated images
* Zone-aware animal detection and spatial classification
* Early warning before animals enter the protected crop area
* Automated deterrent response based on detected threats
* Arduino-based bird deterrent mechanism
* MQTT communication for network-connected deterrent nodes
* Real-time alerts and notifications
* Camera and zone management
* Detection and alert history
* Web-based monitoring dashboard
* REST API and WebSocket-based communication
* MySQL-based data persistence
* Role-based authentication for farmers and administrators

### Technologies Used

**AI Service**

* Python
* FastAPI
* PyTorch
* OpenCV
* NumPy
* Pydantic
* HTTPX

**Backend**

* Java 21
* Spring Boot
* Spring Data JPA / Hibernate
* Spring Security
* JWT
* MySQL
* MQTT
* WebSocket
* jSerialComm

**Frontend**

* React
* TypeScript
* TanStack Start
* Tailwind CSS
* Radix UI

**Hardware & Communication**

* Arduino Uno
* Serial Communication
* MQTT
* Deterrent devices

### Research Focus

The research focuses on developing an integrated crop protection solution that can **detect, verify, respond, notify, record, and review** animal intrusion events. Unlike conventional manual deterrence methods, the proposed system aims to provide species-aware and zone-aware responses while maintaining records of detected threats for later monitoring and analysis.

The system was evaluated using detection accuracy, early-warning capability, processing time, response time, reliability, and functional test scenarios. The research achieved an overall **85.24% accuracy on the held-out test subset**, while additional functional tests verified clear detections, uncertain detections, non-target results, zone boundary cases, severity classification, and system response timing.

Ai Service : https://github.com/kavindu0818/AI-Service-For-Resarch.git

Smart-Crop-Protection-System---Backend: https://github.com/kavindu0818/Smart-Crop-Protection-System---Backend.git



<img width="959" height="419" alt="Screenshot 2026-09-19 170805" src="https://github.com/user-attachments/assets/0b394150-e24e-4895-8a36-ab58ff105f6c" />
<img width="950" height="414" alt="Screenshot 2026-09-19 170854" src="https://github.com/user-attachments/assets/475c91e2-662c-4cc0-9d77-f80e1e88ae9c" />
<img width="951" height="417" alt="Screenshot 2026-09-19 170923" src="https://github.com/user-attachments/assets/9f011112-67dd-4fa9-9efe-f4d994f9c0a5" />
<img width="951" height="415" alt="Screenshot 2026-09-19 170936" src="https://github.com/user-attachments/assets/613e5622-f0e2-44e0-a02d-dfb5cb8c75a0" />
<img width="950" height="415" alt="Screenshot 2026-09-19 171800" src="https://github.com/user-attachments/assets/221692b2-1f25-45d6-856d-6f10ef66d57a" />
<img width="948" height="416" alt="Screenshot 2026-09-19 171912" src="https://github.com/user-attachments/assets/2ee2f26c-d268-4b73-933c-f0e40bf885a0" />






