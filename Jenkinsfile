pipeline {
    agent any

    stages {
        stage('Configure') {
            steps {
                sh 'cmake -S . -B build -G Ninja -DCMAKE_BUILD_TYPE=Release'
            }
        }

        stage('Build') {
            steps {
                sh 'cmake --build build'
            }
        }

        stage('Test') {
            steps {
                sh 'ctest --test-dir build --output-on-failure --output-junit test-results.xml'
            }
        }

        stage('Static analysis') {
            steps {
                sh "clang-tidy -p build --warnings-as-errors='*' engine/src/solar.cpp engine/src/simulator.cpp engine/tools/kahrix_cli.cpp engine/tools/kahrix_server.cpp"
            }
        }

        stage('Sanitizers') {
            steps {
                sh 'cmake -S . -B build-asan -G Ninja -DCMAKE_BUILD_TYPE=Debug -DKAHRIX_SANITIZE=ON'
                sh 'cmake --build build-asan'
                sh 'ctest --test-dir build-asan --output-on-failure'
            }
        }

        stage('Package') {
            steps {
                archiveArtifacts artifacts: 'build/engine/kahrix_cli, build/engine/kahrix_server, build/engine/libkahrix_engine.a, engine/include/kahrix/*.hpp',
                                 fingerprint: true
            }
        }
    }

    post {
        always {
            junit allowEmptyResults: true, testResults: 'build/test-results.xml'
        }
    }
}