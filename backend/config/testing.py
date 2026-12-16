"""Testing environment configuration."""

from .base import BaseConfig


class TestingConfig(BaseConfig):
    DEBUG = True
    TESTING = True
    LOG_LEVEL = "WARNING"
    MONGO_DB_NAME = "catchy_finote_hig_test"
    MONGO_URI = "mongodb://localhost:27017/catchy_finote_hig_test"
    BCRYPT_ROUNDS = 4  # faster test hashing
    PAYMENT_TOGGLE_DEFAULT = False